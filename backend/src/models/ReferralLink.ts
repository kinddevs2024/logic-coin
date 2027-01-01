import { model, Schema } from "mongoose";

const linkSchema = new Schema({
  // The normalized alias is the unique _id. Keep the original spelling for display.
  _id: { type: String, required: true },
  slug: { type: String, required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  referralCode: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, required: true }
}, { versionKey: false });

const daySchema = new Schema({
  _id: { type: String, required: true },
  link: { type: String, required: true },
  day: { type: String, required: true },
  visits: { type: Number, required: true },
  lastAt: { type: Date, required: true },
  slots: { type: Map, of: Number, required: true }
}, { versionKey: false });

export const ReferralLink = model("ReferralLink", linkSchema);
export const ReferralLinkDay = model("ReferralLinkDay", daySchema);
