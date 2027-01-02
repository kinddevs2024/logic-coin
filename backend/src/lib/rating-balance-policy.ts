import type { PipelineStage } from "mongoose";
import { addDays } from "./date.js";

// New rules apply only to whole challenge days from this date onward.
export const RATING_BALANCE_START = "2026-11-20";

export function previousChallengeDay(dayKey: string): string {
  return addDays(dayKey, -1);
}

/** Input rows are ledger entries for a single challenge day. */
export function ratingLedgerTotals(dayKey: string): PipelineStage[] {
  if (dayKey < RATING_BALANCE_START) {
    return [{ $group: { _id: "$userId", total: { $sum: "$amount" } } }];
  }
  return [
    { $group: {
      _id: {
        userId: "$userId",
        baseGame: { $cond: [
          { $and: [{ $eq: ["$metadata.kind", "base"] }, { $ne: [{ $ifNull: ["$metadata.gameKey", ""] }, ""] }] },
          "$metadata.gameKey",
          null
        ] }
      },
      best: { $max: "$amount" },
      sum: { $sum: "$amount" }
    } },
    { $group: {
      _id: "$_id.userId",
      total: { $sum: { $cond: [{ $ne: ["$_id.baseGame", null] }, "$best", "$sum"] } }
    } }
  ];
}

export function dailyBalanceBonus(rank: number | null, count: number): number {
  // New participants receive the lower group's bonus.
  if (rank === null || count <= 0) return 300;
  if (!Number.isSafeInteger(rank) || rank < 1 || rank > count) throw new Error("invalid previous ranking");
  return 100 * (Math.min(2, Math.floor((rank - 1) * 3 / count)) + 1);
}
