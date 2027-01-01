import { createAdPressure } from "./ad-pressure";
import { startup } from "./active-startup";
import { isExpoGo } from "./native-runtime";
import type { RewardedAdProvider } from "./rewarded-ad";
// Expo Go has no advertising SDKs. Never simulate a paid view.
const unavailable: RewardedAdProvider = {
  initialize: async () => false,
  show: async placement => ({ provider: "demo", placement, completed: false, proof: "", reason: "unavailable" }),
  showInterstitial: async () => false,
  showAppOpen: async () => false,
  diagnostics: () => ({ configured: false, initialized: false, testMode: true, rewardedLoaded: false, interstitialLoaded: false, sdkVersion: null }),
};
let sdk: RewardedAdProvider | undefined;
function provider(): RewardedAdProvider {
  if (isExpoGo) return unavailable;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- defer SDK evaluation until the first ad stage
  return sdk ??= require("./rewarded-ad-provider.sdk").rewardedAds as RewardedAdProvider;
}

const pressure = createAdPressure();
export const rewardedAds: RewardedAdProvider = {
  initialize: userId => provider().initialize(userId),
  preload: async format => { await provider().preload?.(format); },
  diagnostics: () => provider().diagnostics(),
  show: (placement, context) => pressure.rewarded(() => startup.duringAd(() => provider().show(placement, context))),
  showInterstitial: placement => pressure.forced(() => startup.duringAd(() => provider().showInterstitial(placement)), false, {
    atBoundary: placement === "challenge-transition" || placement === "navigation-frequency",
  }),
  showAppOpen: () => pressure.forced(() => startup.duringAd(() => provider().showAppOpen()), true),
};
