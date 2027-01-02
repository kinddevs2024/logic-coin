export const API_PREFIX = "/api/v1";

export const SUPPORTED_LANGUAGES = ["en", "ru", "uz"] as const;
export const THEMES = ["auto", "light", "sky", "dark", "green", "blue", "pink", "graphite", "custom"] as const;
export const USER_ROLES = ["user", "manager", "admin", "owner"] as const;

export const DAILY_BONUS_REWARDS_UNITS = [2, 3, 4, 5, 7, 10, 15] as const;
export const WEEKLY_BONUS_REWARD_UNITS = 25;
export const MONTHLY_BONUS_REWARD_UNITS = 100;
export const WEEKLY_REQUIRED_ACTIVE_DAYS = 6;
export const MONTHLY_REQUIRED_ACTIVE_DAYS = 24;

export const LEGACY_DAILY_CHALLENGE_GAME_COUNT = 6;
export const DAILY_CHALLENGE_GAME_COUNT = 7;
export const SEVEN_GAME_CHALLENGE_START_DAY = "2026-12-07";

export function dailyChallengeGameCount(dayKey: string) {
  return dayKey < SEVEN_GAME_CHALLENGE_START_DAY ? LEGACY_DAILY_CHALLENGE_GAME_COUNT : DAILY_CHALLENGE_GAME_COUNT;
}
export const MAX_GAME_COINS = 1_000;
export const MAX_CHALLENGE_SCORE = 1_000_000_000;
export const MAX_CHALLENGE_DURATION_MS = 3_600_000;
export const NO_GIFT_COINS_START_DAY = "2026-12-07";
export const CONTEST_COIN_TIERS_START_DAY = "2026-12-07";
export const CONTEST_COIN_TIERS_TOP_RANK = 10;
export const NO_GIFT_COINS_TOP_RANK = 6;

export function canReceiveContestGiftCoins(dayKey: string, rank: number) {
  if (dayKey >= CONTEST_COIN_TIERS_START_DAY) return rank > CONTEST_COIN_TIERS_TOP_RANK;
  return dayKey < NO_GIFT_COINS_START_DAY || rank > NO_GIFT_COINS_TOP_RANK;
}

export function dailyPlacementCoinPrizes(dayKey: string, amounts?: readonly number[]) {
  return Array.from({ length: NO_GIFT_COINS_TOP_RANK }, (_, index) =>
    canReceiveContestGiftCoins(dayKey, index + 1) ? amounts?.[index] ?? 100 : 0
  );
}

export const CONTEST_CASH_TOP_PERCENT = 0.1;
export const CONTEST_CASE_PERCENT = 0.45;
export const CONTEST_RANDOM_PERCENT = 0.35;
export const CONTEST_CONSOLATION_COINS = 500;
export const CONTEST_STANDARD_CASE_KIND = "standard";
export const DEFAULT_DAILY_PRIZE_MIN_UNITS = 0;
export const DEFAULT_DAILY_PRIZE_MAX_UNITS = 250;
export const DEFAULT_DAILY_PRIZE_POOL_UNITS = 1_000;
export const NEW_CHALLENGE_CASH_LIMIT_UNITS = 250;
export const GIFT_TIME_EXTENSION_SECONDS = 15;
export const GIFT_REPLAY_COUNT = 1;
export const GIFT_COIN_AMOUNT = 500;
// Referral rewards are additional platform-funded credits: they never reduce
// the prize received by the player who won it.
export const REFERRAL_DIRECT_PRIZE_SHARE_PERCENT = 15;
export const REFERRAL_SECOND_LEVEL_PRIZE_SHARE_PERCENT = 5;
