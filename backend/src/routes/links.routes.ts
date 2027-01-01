import { Router, type RequestHandler } from "express";
import { ApiError } from "../lib/api-error.js";
import { isVisit, linkName, reportDay, visitTime } from "../lib/referral-links.js";
import { requestLanguage } from "../lib/request-language.js";
import { requireAdmin } from "../middleware/admin.js";
import { requireAuth } from "../middleware/auth.js";
import { ReferralLink, ReferralLinkDay } from "../models/ReferralLink.js";
import { User } from "../models/User.js";

export const adminLinks = Router();
adminLinks.use(requireAuth, requireAdmin, (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

adminLinks.post("/", async (req, res) => {
  const raw: unknown = req.body?.slug;
  const name = linkName(typeof raw === "string" ? raw.trim().replace(/^\//, "") : raw);
  if (!name) throw new ApiError(400, "invalid_link", "Проверьте название. Системные адреса заняты.");
  const creator = await User.findById(req.auth!.userId).select("referralCode").lean();
  if (!creator || !/^[a-z0-9-]{4,32}$/i.test(creator.referralCode)) {
    throw new ApiError(409, "missing_referral", "У аккаунта нет кода приглашения");
  }
  try {
    const link = await ReferralLink.create({
      _id: name.key, slug: name.slug, createdBy: creator._id, referralCode: creator.referralCode
    });
    res.status(201).json({ data: {
      slug: link.slug, referralCode: link.referralCode, createdAt: link.createdAt,
      total: 0, lastAt: null, slots: {}
    } });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new ApiError(409, "link_taken", "Этот адрес уже занят");
    }
    throw error;
  }
});

adminLinks.get("/", async (req, res) => {
  const day = reportDay(req.query.day);
  const [links, stats] = await Promise.all([
    ReferralLink.find().sort({ createdAt: -1 }).lean(),
    ReferralLinkDay.aggregate<{
      _id: string; total: number; lastAt: Date; slots: Record<string, number> | null
    }>([{
      $project: {
        link: 1, visits: 1, lastAt: 1,
        selected: { $cond: [{ $eq: ["$day", day] }, "$slots", {}] }
      }
    }, {
      $group: {
        _id: "$link", total: { $sum: "$visits" }, lastAt: { $max: "$lastAt" },
        slots: { $mergeObjects: "$selected" }
      }
    }])
  ]);
  const byLink = new Map(stats.map(row => [row._id, row]));
  res.json({ data: { day, links: links.map(link => {
    const row = byLink.get(link._id);
    return {
      slug: link.slug, referralCode: link.referralCode, createdAt: link.createdAt,
      total: row?.total ?? 0, lastAt: row?.lastAt ?? null, slots: row?.slots ?? {}
    };
  }) } });
});

async function recordVisit(key: string, at: Date) {
  const { day, slot } = visitTime(at);
  const filter = { _id: key + ":" + day };
  // One atomic write for both counters, even on the first concurrent clicks of a day.
  const update = {
    $setOnInsert: { link: key, day },
    $inc: { visits: 1, ["slots." + slot]: 1 },
    $max: { lastAt: at }
  };
  try {
    await ReferralLinkDay.updateOne(filter, update, { upsert: true, setDefaultsOnInsert: false });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    await ReferralLinkDay.updateOne(filter, update);
  }
}

// Only the final, unmatched one-segment paths on the main host reach this handler.
export const openLink: RequestHandler = async (req, res, next) => {
  const name = linkName(req.params.slug);
  if (!name) return next();
  const at = new Date();
  const link = await ReferralLink.findById(name.key).select("referralCode").lean();
  if (!link) return next();
  if (isVisit(req.method, [req.get("purpose"), req.get("sec-purpose"), req.get("x-purpose")].join(" "), req.get("user-agent"))) {
    await recordVisit(name.key, at);
  }
  res.set({ "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" });
  res.redirect(302, "/invite/" + encodeURIComponent(link.referralCode) + "?preview=3&lang=" + requestLanguage(req));
};
