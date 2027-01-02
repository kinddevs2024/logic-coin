import type { ThemePreference } from "@/constants/theme";

export type Language = "ru" | "uz" | "en";
export type AuthMode = "guest" | "authenticated" | null;

export type Wallet = {
  availableUnits: number;
  availableCents: number;
  lockedUnits: number;
  lockedCents: number;
  lifetimeEarnedUnits?: number;
  lifetimeEarnedCents?: number;
  referralEarnedUnits?: number;
  referralEarnedCents?: number;
  unitValueCents?: number;
  currency?: string;
};

export type CoinWallet = {
  balance: number;
  lifetimeEarned: number;
  referralEarned: number;
};

export type UserPreferences = {
  homeIntroSeen?: boolean;
  language: Language;
  theme: ThemePreference;
  customTheme?: {wallpaperUrl: string; accent: string; dark: boolean};
  savingsGoalCents: number;
  notificationsEnabled: boolean;
  dailyReminderEnabled: boolean;
  timezone: string;
};

export type User = {
  id?: string;
  role?: "user" | "manager" | "admin" | "owner";
  name: string;
  email?: string;
  avatarUrl?: string | null;
  countryCode?: string | null;
  referralCode?: string;
  username?: string | null;
  emailVerified?: boolean;
  preferences?: UserPreferences;
  wallet?: Partial<Wallet>;
  coins?: Partial<CoinWallet>;
};

export type GraceStreak = {
  activeDays: number;
  calendarSpanDays: number;
  graceDaysUsed: number;
  lastActiveDay: string | null;
};

export type ActivityDay = {
  dayKey: string;
  actionCount: number;
  rewardUnits: number;
};

export type ActivityOverview = {
  from?: string;
  to?: string;
  timezone?: string;
  totalActiveDays: number;
  streak: GraceStreak;
  days: ActivityDay[];
};

export type BonusKind = "daily" | "weekly" | "monthly";

export type BonusTier = {
  key: string;
  rewardUnits: number;
  claimed: boolean;
  available: boolean;
  activeDays?: number;
  requiredActiveDays?: number;
  period?: { from: string; to: string };
};

export type BonusOverview = {
  timezone: string;
  today: string;
  streak: GraceStreak;
  daily: BonusTier;
  weekly: BonusTier;
  monthly: BonusTier;
};

export type ReferralOverview = {
  nextOffset?: number | null;
  code: string;
  link: string;
  invitedCount: number;
  verifiedInvitedCount: number;
  earnedUnits: number;
  earnedCents: number;
  earnedCoins?: number;
  signupRewardUnits: number;
  friends: {
    id: string;
    name: string;
    avatarUrl: string | null;
    invitedCount?: number;
    earnedCents?: number;
    directEarnedCents?: number;
    indirectEarnedCents?: number;
    verified: boolean;
    joinedAt: string;
  }[];
  history: {
    id: string;
    amountUnits: number;
    amountCents: number;
    createdAt: string;
  }[];
  coinHistory?: {
    id: string;
    amount: number;
    createdAt: string;
  }[];
};

export type Withdrawal = {
  id: string;
  hasCardDetails?: boolean;
  amountCents: number;
  amountUnits: number;
  method: "sandbox" | "bank_card";
  accountLabel?: string | null;
  cardBrand?: "visa" | "mastercard" | "uzcard" | "humo" | "other" | null;
  cardLast4?: string | null;
  status: string;
  requestedAt: string;
  processedAt?: string | null;
  idempotentReplay?: boolean;
};

export type WithdrawalOverview = {
  sandbox: true;
  processingTimeHours: number;
  minimumCents: number;
  eligible: boolean;
  wallet: Wallet;
  withdrawals: Withdrawal[];
};

export type GameDifficulty = "easy" | "medium" | "hard";

export type GameCatalogItem = {
  id: string;
  key: string;
  slug: string;
  icon: string;
  color: string;
  engine: "native" | "webview";
  clientPath?: string | null;
  assetPath?: string | null;
  difficulty: GameDifficulty;
  title: string;
  description: string;
  titleI18n?: Partial<Record<Language, string>>;
  descriptionI18n?: Partial<Record<Language, string>>;
  challengeEnabled: boolean;
  practiceEnabled: boolean;
};

export type ChallengeGameState = {
  status: "not_started" | "started" | "completed";
  score: number | null;
  coinsAwarded: number;
  doubled: boolean;
  completedAt: string | null;
};

export type TodayChallengeGame = GameCatalogItem & {
  attemptLimit?: number;
  state: ChallengeGameState;
};

export type ChallengeDoublingInfo = {
  firstGameKey: string | null;
  gameDoubled: boolean;
  dayDoubled: boolean;
  dayEligible: boolean;
};

export type DailyPrizeConfig = {
  newcomerPoolUnits?: number;
  cashMinUnits: number;
  cashMaxUnits: number;
  poolUnits: number;
};

export type TodayChallenges = {
  status: "published" | "no_challenge";
  available: boolean;
  dayKey: string;
  nextChallengeAt: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  revision?: string | null;
  totalCount: number;
  completedCount: number;
  gamesCompletedToday?: number;
  totalCoinsToday: number;
  monthlyChallengeCount?: number;
  monthlyCompletedDays?: number;
  weeklyCompletedDays?: number;
  monthlyDaysInMonth?: number;
  games: TodayChallengeGame[];
  coins: CoinWallet;
  doubling?: ChallengeDoublingInfo;
  prizes: DailyPrizeConfig | null;
};

export type GiftItem = {
  id: string;
  kind: "time_extension" | "extra_time" | "replay" | "coin" | "hint";
  amountSeconds: number | null;
  replayCount: number | null;
  coinAmount: number | null;
  activationMode: "manual" | "next_challenge";
  sourceDayKey: string | null;
  status: "available" | "used";
  description: string;
  usedAt: string | null;
  usedOnGameKey: string | null;
  createdAt: string;
};

export type GiftUseEffect =
  | { kind: "time_extension"; additionalTimeSeconds: number }
  | { kind: "replay"; replayCount: number; gameKey: string }
  | { kind: "coin"; coinsCredited: number }
  | { kind: "hint"; gameKey: string; lettersRevealed: 1 };

export type ContestRewardType = "cash" | "box" | "random" | "coins" | "legacy_case";

export type ContestRewardResult = {
  id: string;
  userId: string;
  dayKey: string;
  totalCoins: number;
  completedGamesCount: number;
  rank: number;
  rewardType: ContestRewardType;
  cashUnits: number;
  coinAmount: number;
  replayCount: number;
  extraTimeSeconds: number;
  giftKind: "extra_time" | "replay" | "coin" | "hint" | null;
  claimStatus: "pending" | "claiming" | "claimed";
  claimedAt: string | null;
  settledAt: string;
};

export type ContestStanding = ContestRewardResult & {
  name: string;
  avatarUrl: string | null;
  countryCode: string | null;
};

export type PendingContestReward = {
  result: ContestRewardResult;
  standings: ContestStanding[];
};

export type LeaderboardMetric = "today" | "yesterday" | "allTime";

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  name: string;
  avatarUrl: string | null;
  countryCode: string | null;
  value: number;
  walletBalanceUnits: number;
  coinBalance: number;
  isCurrentUser?: boolean;
};

export type LeaderboardPayload = {
  metric: LeaderboardMetric;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
};

export type BootstrapPayload = {
  user: User & { preferences: UserPreferences; wallet: Wallet };
  tasks?: unknown[];
  todayChallenges?: TodayChallenges;
  bonuses?: BonusOverview;
  activity: {
    totalActiveDays: number;
    streak: GraceStreak;
  };
  referral?: ReferralOverview;
  economy: {
    currency: string;
    unitValueCents: number;
    minimumWithdrawalCents: number;
    withdrawalsAreSandbox: boolean;
    taskProvider: string;
  };
  supported: {
    languages: Language[];
  };
};

export type TaskCategory =
  | "daily"
  | "quick"
  | "boost"
  | "social"
  | "streak";

export type LogicTask = {
  id: string;
  titleKey: string;
  descriptionKey: string;
  rewardUnits: number;
  category: TaskCategory;
  icon: "play" | "layers" | "sparkles" | "calendar" | "people";
  color: string;
  repeatable?: boolean;
  available?: boolean;
  remainingToday?: number;
  cooldownRemainingSeconds?: number;
};

export type LeaderboardPage = {
  total: number;
  offset: number;
  limit: number;
  leaderboards: Record<LeaderboardMetric, LeaderboardPayload>;
};
