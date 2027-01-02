import { dailyPlacementCoinPrizes } from "../config/constants.js";
import { challengeDoublingEnabled } from "../lib/challenge-doubling-policy.js";
import { TOP_THIRTY_CONTEST_POLICY, NEWCOMER_START, newcomerReserve } from "../lib/top-thirty-contest-plan.js";
import { randomUUID } from "node:crypto";
import { connection, type Types } from "mongoose";
import {
  dailyChallengeGameCount,
  DEFAULT_DAILY_PRIZE_MAX_UNITS,
  DEFAULT_DAILY_PRIZE_MIN_UNITS,
  DEFAULT_DAILY_PRIZE_POOL_UNITS,
  NEW_CHALLENGE_CASH_LIMIT_UNITS
} from "../config/constants.js";
import { env } from "../config/env.js";
import { currentMonthBounds, dayBoundsInTimeZone, localDayKey } from "../lib/date.js";
import { ApiError } from "../lib/api-error.js";
import { ratingLedgerTotals } from "../lib/rating-balance-policy.js";
import { pickSeededSubset } from "../lib/seeded-random.js";
import { TOP_TEN_CONTEST_POLICY, newContestPayoutSeed } from "../lib/top-ten-contest-plan.js";
import { ChallengeAttempt } from "../models/ChallengeAttempt.js";
import { CoinLedgerEntry } from "../models/CoinLedgerEntry.js";
import { DailyChallengeSet } from "../models/DailyChallengeSet.js";
import { Game } from "../models/Game.js";
import { NotificationEvent } from "../models/NotificationEvent.js";
import { User, type UserDocument } from "../models/User.js";
import { ChallengeAdReward } from "../models/ChallengeAdReward.js";
import { serializeCoins, serializeGame } from "./serialization.service.js";
import { settleExpiredDailyContests } from "./contest.service.js";
import { dispatchNotificationEvent } from "./notification.service.js";
import { getMonthlyChallengeActivity } from "./monthly-challenge-activity.service.js";

// One Second is deliberately a fixed seven-attempt challenge. Keeping the
// rule server-side makes every published day consistent, including days that
// were configured before this rule existed.
const ONE_SECOND_CHALLENGE_ATTEMPT_LIMIT = 10;

export function challengeDayKey(date: Date = new Date()): string {
  return localDayKey(date, env.DEFAULT_TIMEZONE);
}

export async function selectDailyChallengeGameKeys(dayKey: string, eligibleKeys: readonly string[], selectionSeed: string) {
  const scheduled = await connection.collection<{ _id: string; gameKey: string }>("daily_challenge_game_overrides")
    .findOne({ _id: dayKey });
  const keys = pickSeededSubset(eligibleKeys, dailyChallengeGameCount(dayKey), selectionSeed);
  if (scheduled && eligibleKeys.includes(scheduled.gameKey) && !keys.includes(scheduled.gameKey)) {
    keys[keys.length - 1] = scheduled.gameKey;
  }
  return keys;
}

export async function getDailyChallengeSet(dayKey: string = challengeDayKey()) {
  await settleExpiredDailyContests(dayKey);
  return ensureDailyChallengeSet(dayKey);
}

/**
 * Guarantees that a challenge exists for the requested day so a new one
 * appears every 24 hours without manual publishing.
 *
 * A missing set is auto-created (published with the scheduled number of eligible games,
 * default prizes) only for today or past days. Future days are left alone
 * so admins can configure them manually. Returns null when there is
 * nothing to create (future day, or too few eligible games).
 */
export async function ensureDailyChallengeSet(dayKey: string = challengeDayKey()) {
  const existing = await DailyChallengeSet.findOne({ dayKey });
  if (existing) return existing;
  if (dayKey > challengeDayKey()) return null;

  const eligibleGames = await Game.find({ enabled: true, challengeEnabled: true })
    .sort({ sortOrder: 1, _id: 1 })
    .lean();
  if (eligibleGames.length < dailyChallengeGameCount(dayKey)) return null;

  const selectionSeed = `auto-daily:${dayKey}:${randomUUID()}`;
  const pickedKeys = await selectDailyChallengeGameKeys(dayKey, eligibleGames.map((game) => game.key), selectionSeed);
  const gamesByKey = new Map(eligibleGames.map((game) => [game.key, game]));
  const gameIds = pickedKeys.map((key) => gamesByKey.get(key)!._id);
  // Automatic challenges share fixed daily boundaries, independent of visits.
  const { from: publishedAt, to: endsAt } = dayBoundsInTimeZone(dayKey, env.DEFAULT_TIMEZONE);

  const set = await DailyChallengeSet.findOneAndUpdate(
    { dayKey },
    {
      $setOnInsert: {
        dayKey,
        timezone: env.DEFAULT_TIMEZONE,
        status: "published",
        selectionMode: "random",
        selectionSeed,
        gameIds,
        cashPrizeMinUnits: DEFAULT_DAILY_PRIZE_MIN_UNITS,
        cashPrizeMaxUnits: DEFAULT_DAILY_PRIZE_MAX_UNITS,
        prizePoolUnits: DEFAULT_DAILY_PRIZE_POOL_UNITS,
        payoutPolicy: TOP_THIRTY_CONTEST_POLICY,
        payoutSeed: newContestPayoutSeed(),
        cashPrizeLimitUnits: NEW_CHALLENGE_CASH_LIMIT_UNITS,
        descendingCashPrizes: true,
        coinPrizeAmounts: [0, 0, 0, 0, 0, 0],
        maxAttemptsPerGame: 1,
        oneSecondAttemptLimit: ONE_SECOND_CHALLENGE_ATTEMPT_LIMIT,
        publishedAt,
        endsAt,
        publishedBySubject: "auto-daily"
      }
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  const notification = await NotificationEvent.findOneAndUpdate(
    { eventKey: `daily-challenge-published:${dayKey}` },
    {
      $setOnInsert: {
        type: "daily_challenge_published",
        audience: "all_users",
        status: "queued",
        targetCount: 0,
        payload: {
          dayKey,
          gameKeys: pickedKeys,
          title: "Новый челлендж доступен",
          body: `Новых игр сегодня: ${dailyChallengeGameCount(dayKey)}. Откройте Logic Coin, чтобы сыграть.`
        }
      }
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  if (notification.status === "queued") await dispatchNotificationEvent(notification._id);
  return set;
}

export async function getTodayChallengeOverview(userId: Types.ObjectId, account?: Pick<UserDocument, "preferences" | "coins">) {
  const user = account ?? await User.findById(userId).select("preferences.language coins");
  if (!user) {
    throw new ApiError(404, "user_not_found", "User not found");
  }
  const language = user.preferences.language ?? "ru";
  const dayKey = challengeDayKey();
  const todayBounds = dayBoundsInTimeZone(dayKey, env.DEFAULT_TIMEZONE);
  const month = currentMonthBounds(dayKey);
  const [monthlyChallengeDays, gamesCompletedToday, monthlyActivity] = await Promise.all([
    typeof ChallengeAttempt.distinct === "function"
      ? ChallengeAttempt.distinct("dayKey", { userId, mode: "challenge", status: { $in: ["started", "completed"] }, dayKey: { $gte: month.from, $lte: month.to } })
      : [],
    typeof ChallengeAttempt.countDocuments === "function"
      ? ChallengeAttempt.countDocuments({ userId, status: "completed", completedAt: { $gte: todayBounds.from, $lt: todayBounds.to } })
      : 0,
    getMonthlyChallengeActivity(userId, dayKey)
  ]);
  // Reading a page must not perform prize settlement or publish a daily set.
  // The server's existing daily-cycle worker owns both operations.
  const set = await DailyChallengeSet.findOne({ dayKey });
  const expired = set?.endsAt ? set.endsAt.getTime() <= Date.now()
    : Boolean(set?.publishedAt && set.publishedAt.getTime() <= Date.now() - 86_400_000);
  if (!set || set.status !== "published" || expired) {
    return {
      status: "no_challenge" as const,
      available: false,
      dayKey,
      nextChallengeAt: dayBoundsInTimeZone(dayKey, env.DEFAULT_TIMEZONE).to.toISOString(),
      totalCount: 0,
      completedCount: 0,
      gamesCompletedToday,
      totalCoinsToday: 0,
      monthlyChallengeCount: monthlyChallengeDays.length,
      monthlyCompletedDays: monthlyActivity.completedDays,
      weeklyCompletedDays: monthlyActivity.weeklyCompletedDays,
      monthlyDaysInMonth: monthlyActivity.daysInMonth,
      games: [],
      coins: serializeCoins(user.coins),
      doubling: {
        firstGameKey: null,
        gameDoubled: false,
        dayDoubled: false,
        dayEligible: false
      },
      prizes: null
    };
  }
  const gameIds = set.gameIds as Types.ObjectId[];

  const [games, attempts, dayDoubleEntry, ledgerTotal] = await Promise.all([
    Game.find({ _id: { $in: gameIds }, enabled: true }).lean(),
    ChallengeAttempt.find({
      userId,
      dayKey,
      mode: "challenge",
      status: { $in: ["started", "completed"] }
    }).lean(),
    CoinLedgerEntry.exists({
      userId,
      type: "challenge_coin_reward",
      sourceId: `double-day:${dayKey}`
    }),
    CoinLedgerEntry.aggregate<{ total: number }>([
      {
        $match: {
          userId,
          type: "challenge_coin_reward",
          "metadata.dayKey": dayKey
        }
      },
      ...ratingLedgerTotals(dayKey)
    ])
  ]);

  const gamesById = new Map(games.map((game) => [game._id.toString(), game]));
  const attemptsByGame = new Map(attempts.map((attempt) => [attempt.gameId.toString(), attempt]));
  const items = gameIds
    .map((gameId) => {
      const game = gamesById.get(gameId.toString());
      if (!game) return null;
      const attempt = attemptsByGame.get(gameId.toString());
      const metadata = (attempt?.metadata ?? {}) as { doubled?: boolean };
      return {
        ...serializeGame(game, language),
        ...(game.key === "one-second" ? { attemptLimit: ONE_SECOND_CHALLENGE_ATTEMPT_LIMIT } : {}),
        state: {
          status: attempt?.status ?? "not_started",
          score: attempt?.score ?? null,
          coinsAwarded: (attempt?.coinsAwarded ?? 0) + (attempt?.fortuneCoinsAwarded ?? 0),
          doubled: metadata.doubled === true,
          completedAt: attempt?.completedAt?.toISOString() ?? null
        }
      };
    })
    .filter((item) => item !== null);

  const completedCount = items.filter((item) => item.state.status === "completed").length;
  const adRewards = await ChallengeAdReward.find({ userId, dayKey }).select("amount").lean();
  const adCoins = adRewards.reduce((total, reward) => total + reward.amount, 0);
  return {
    status: "published" as const,
    available: true,
    dayKey,
    nextChallengeAt: null,
    startsAt: dayBoundsInTimeZone(dayKey, env.DEFAULT_TIMEZONE).from.toISOString(),
    endsAt: set.endsAt?.toISOString() ?? null,
    revision: set.updatedAt?.toISOString() ?? null,
    totalCount: items.length,
    completedCount,
    gamesCompletedToday,
    totalCoinsToday: (ledgerTotal[0]?.total ?? 0) + adCoins,
    monthlyChallengeCount: monthlyChallengeDays.length,
    monthlyCompletedDays: monthlyActivity.completedDays,
    weeklyCompletedDays: monthlyActivity.weeklyCompletedDays,
    monthlyDaysInMonth: monthlyActivity.daysInMonth,
    games: items,
    coins: serializeCoins(user.coins),
    doubling: {
      firstGameKey: items[0]?.key ?? null,
      gameDoubled: items[0]?.state.doubled ?? false,
      dayDoubled: Boolean(dayDoubleEntry),
      dayEligible: challengeDoublingEnabled(dayKey) && items.length === dailyChallengeGameCount(dayKey) && completedCount === items.length
    },
    prizes: {
      cashMinUnits: set.cashPrizeMinUnits,
      cashMaxUnits: set.cashPrizeMaxUnits,
      newcomerPoolUnits: dayKey >= NEWCOMER_START && set.payoutPolicy === TOP_THIRTY_CONTEST_POLICY ? newcomerReserve(set.prizePoolUnits) : 0,
      poolUnits: set.prizePoolUnits
      ,coinPrizeAmounts:  [0, 0, 0, 0, 0, 0]
    }
  };
}
