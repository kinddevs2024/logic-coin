export type RewardedAdPlacement =
  | "challenge-first-game"
  | "challenge-first-replay"
  | "challenge-third-game"
  | "challenge-day-complete"
  | "navigation-frequency"
  | "practice-replay"
  | "fortune-wheel"
  | "home-gift";

export type InterstitialAdPlacement =
  | "challenge-transition"
  | "challenge-checkpoint"
  | "navigation-frequency"
  | "game-complete";

export type RewardedAdReceipt = {
  provider: "yandex" | "appodeal" | "monetag" | "demo";
  placement: RewardedAdPlacement;
  completed: boolean;
  proof: string;
  amount?: number;
  currency?: string;
  reason?: "unavailable" | "dismissed" | "failed" | "timeout";
};

export type AdsDiagnostics = {
  configured: boolean;
  initialized: boolean;
  testMode: boolean;
  rewardedLoaded: boolean;
  interstitialLoaded: boolean;
  sdkVersion: string | null;
};

export interface RewardedAdProvider {
  initialize(userId?: string): Promise<boolean>;
  preload?(format: "interstitial" | "backup" | "rewarded"): Promise<void>;
  show(placement: RewardedAdPlacement, context?: { sessionId: string }): Promise<RewardedAdReceipt>;
  showInterstitial(placement: InterstitialAdPlacement): Promise<boolean>;
  showAppOpen(): Promise<boolean>;
  diagnostics(): AdsDiagnostics;
}

export { rewardedAds } from "./rewarded-ad-provider";
