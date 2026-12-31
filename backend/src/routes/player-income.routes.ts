import { Schema, model, models, type Model, type InferSchemaType } from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { User } from "../models/User.js";
import { ApiError } from "../lib/api-error.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "express-rate-limit";

const DAY = 86400000;
const offset = 5 * 3600000;
const dayStart = (ms: number) => Math.floor((ms + offset) / DAY) * DAY - offset;
const schema = new Schema({
  _id: {type: String, required: true},
  userId: {type: Schema.Types.ObjectId, required: true},
  at: {type: Date, required: true},
  format: String, precision: String, nanoUsd: Number
}, {versionKey: false});
schema.index({at: 1}, {expireAfterSeconds: 100 * 86400});
type RecordType = InferSchemaType<typeof schema>;
const Log = (models.AdIncome as Model<RecordType> | undefined) ?? model<RecordType>("AdIncome", schema);
export const input = z.object({
  account: z.string().regex(/^[a-f0-9]{24}$/),
  batch: z.array(z.object({
    id: z.string().uuid(), format: z.enum(["rewarded","interstitial","open"]),
    time: z.number().int().safe(), nanoUsd: z.number().int().min(0).max(1e10),
    precision: z.string().max(80)
  }).strict()).max(50)
}).strict();

export function measurements(body: z.infer<typeof input>, userId: string, now: number) {
  if (body.account !== userId) throw new ApiError(403,"wrong_account","Account changed");
  const today = dayStart(now);
  const rows = [{_id: userId + ":visit:" + today, userId, at: new Date(now), format:"visit", nanoUsd:0, precision:""}];
  for (const row of body.batch) {
    if (row.time < now - 7 * DAY || row.time > now + 300000) continue;
    rows.push({_id:userId + ":" + row.id, userId, at:new Date(Math.min(row.time,now)), format:row.format,
      nanoUsd:row.nanoUsd, precision:row.precision});
  }
  return rows;
}

export const incomeRouter = Router();

incomeRouter.post("/impressions", requireAuth, rateLimit({windowMs:60000,limit:20,keyGenerator:req=>String(req.auth!.userId)}), async (req,res) => {
  const parsed = input.safeParse(req.body);
  if (!parsed.success) throw new ApiError(400,"invalid_measurement","Invalid measurements");
  const rows = measurements(parsed.data,String(req.auth!.userId),Date.now());
  await Log.bulkWrite(rows.map(row=>({updateOne:{filter:{_id:row._id},update:{$setOnInsert:row},upsert:true}})),{ordered:false});
  res.json({data:{received:true}});
});

export function category(created:number, days:number, now:number) {
  return created >= dayStart(now)-6*DAY ? "new" : days >= 3 ? "regular" : "other";
}
incomeRouter.get("/player-income", requireAuth, async (req,res) => {
  const owner = await User.exists({_id:req.auth!.userId,role:"owner"});
  if (!owner) throw new ApiError(403,"owner_required","Access denied");
  res.setHeader("Cache-Control","private, no-store");
  const days = Number(req.query.days ?? 30);
  if (![1,7,30,90].includes(days)) throw new ApiError(400,"bad_period","Invalid period");
  const now=Date.now(), start=dayStart(now)-(days-1)*DAY;
  const players=await Log.aggregate([
    {$match:{at:{$gte:new Date(start),$lte:new Date(now)}}},
    {$group:{_id:"$userId", nanoUsd:{$sum:"$nanoUsd"},
      views:{$sum:{$cond:[{$eq:["$format","visit"]},0,1]}},
      dates:{$addToSet:{$dateToString:{date:"$at",format:"%Y-%m-%d",timezone:"+05:00"}}}}},
    {$lookup:{from:User.collection.name,localField:"_id",foreignField:"_id",as:"profile"}},
    {$unwind:"$profile"},
    {$project:{name:"$profile.name",username:"$profile.username",created:"$profile.createdAt",nanoUsd:1,views:1,days:{$size:"$dates"}}},
    {$sort:{nanoUsd:-1,_id:1}}
  ]).allowDiskUse(true);
  res.json({data:players.map(({created,...p})=>({...p,group:category(+created,p.days,now)}))});
});
