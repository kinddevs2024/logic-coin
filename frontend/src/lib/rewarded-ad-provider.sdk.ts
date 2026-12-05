import Appodeal, {
  AppodealAdType,
  AppodealInterstitialEvents,
  AppodealRewardedEvents,
  AppodealLogLevel,
  AppodealSdkEvents,
} from "react-native-appodeal";
import { Platform } from "react-native";

import type {
  AdsDiagnostics,
  InterstitialAdPlacement,
  RewardedAdPlacement,
  RewardedAdProvider,
  RewardedAdReceipt,
} from "./rewarded-ad";
import { yandexRewardedAds } from "./yandex-rewarded.native";

const APP_KEY = process.env.EXPO_PUBLIC_APPODEAL_APP_KEY?.trim() ?? "";
const TEST_MODE =
  __DEV__ || process.env.EXPO_PUBLIC_APPODEAL_TEST_MODE?.toLowerCase() === "true";
const AD_TYPES =
  AppodealAdType.INTERSTITIAL |
  AppodealAdType.BANNER |
  AppodealAdType.REWARDED_VIDEO;
const LOAD_TIMEOUT_MS = 15_000;
const SHOW_TIMEOUT_MS = 120_000;

type Subscription = { remove: () => void };

function createReceiptId(placement: RewardedAdPlacement) {
  const random = Math.random().toString(36).slice(2, 12);
  return `appodeal-${placement}-${Date.now()}-${random}`;
}

function waitForLoaded(type: AppodealAdType, loadedEvent: string, failedEvent: string) {
  if (Appodeal.isLoaded(type)) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const subscriptions: Subscription[] = [];
    let settled = false;
    let timeout: ReturnType<typeof setTimeout>;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      subscriptions.forEach((subscription) => subscription.remove());
      clearTimeout(timeout);
      resolve(value);
    };
    subscriptions.push(Appodeal.addEventListener(loadedEvent, () => finish(true)));
    subscriptions.push(Appodeal.addEventListener(failedEvent, () => finish(false)));
    timeout = setTimeout(() => finish(false), LOAD_TIMEOUT_MS);
    if (Appodeal.isLoaded(type)) finish(true);
    else {
      Appodeal.cache(type);
      if (Appodeal.isLoaded(type)) finish(true);
    }
  });
}

class AppodealRewardedAdProvider implements RewardedAdProvider {
  private initialized = false;
  private initializing: Promise<boolean> | null = null;
  private showingRewarded = false;
  private showingInterstitial = false;

  async initialize(userId?: string) {
    const [yandexReady, appodealReady] = await Promise.all([
      yandexRewardedAds.initialize(),
      this.initializeAppodeal(userId),
    ]);
    return yandexReady || appodealReady;
  }

  private initializeAppodeal(userId?: string) {
    if (userId) Appodeal.setUserId(userId);
    if (this.initialized) return Promise.resolve(true);
    if (this.initializing) return this.initializing;
    if (Platform.OS !== "android" || !APP_KEY) return Promise.resolve(false);

    this.initializing = new Promise<boolean>((resolve) => {
      let settled = false;
      let timeout: ReturnType<typeof setTimeout>;
      const subscription = Appodeal.addEventListener(
        AppodealSdkEvents.INITIALIZED,
        () => finish(true),
      );
      const finish = (value: boolean) => {
        if (settled) return;
        settled = true;
        subscription.remove();
        clearTimeout(timeout);
        this.initialized = value;
        resolve(value);
      };
      timeout = setTimeout(
        () => finish(Appodeal.isInitialized(AD_TYPES)),
        LOAD_TIMEOUT_MS,
      );

      Appodeal.setTesting(TEST_MODE);
      Appodeal.setLogLevel(TEST_MODE ? AppodealLogLevel.VERBOSE : AppodealLogLevel.NONE);
      Appodeal.setChildDirectedTreatment(false);
      Appodeal.setSmartBanners(true);
      Appodeal.setBannerAnimation(true);
      Appodeal.initialize(APP_KEY, AD_TYPES);
    }).finally(() => {
      this.initializing = null;
    });

    return this.initializing;
  }

  async show(placement: RewardedAdPlacement): Promise<RewardedAdReceipt> {
    const yandexReceipt = await yandexRewardedAds.show(placement);
    // A timeout is ambiguous: Yandex may still be on screen. Do not display a
    // second provider over it or award a late duplicate reward.
    if (yandexReceipt.completed || yandexReceipt.reason === "dismissed" || yandexReceipt.reason === "timeout") return yandexReceipt;
    if (!(await this.initializeAppodeal())) {
      console.warn("[Ads] No rewarded provider initialized", { placement, reason: yandexReceipt.reason });
      return yandexReceipt;
    }
    const loaded = await waitForLoaded(
      AppodealAdType.REWARDED_VIDEO,
      AppodealRewardedEvents.LOADED,
      AppodealRewardedEvents.FAILED_TO_LOAD,
    );
    if (!loaded) {
      console.warn("[Ads] Rewarded ad failed to load", { placement });
      return { ...yandexReceipt, reason: "unavailable" };
    }
    return new Promise<RewardedAdReceipt>((resolve) => {
      let rewarded = false;
      let settled = false;
      let timeout: ReturnType<typeof setTimeout>;
      const subscriptions: Subscription[] = [];
      const finish = (completed: boolean, reason?: RewardedAdReceipt["reason"]) => {
        if (settled) return;
        settled = true;
        subscriptions.forEach((subscription) => subscription.remove());
        clearTimeout(timeout);
        resolve({
          provider: "appodeal",
          placement,
          completed,
          proof: createReceiptId(placement),
          reason,
        });
      };
      subscriptions.push(Appodeal.addEventListener(AppodealRewardedEvents.REWARD, () => { rewarded = true; }));
      subscriptions.push(Appodeal.addEventListener(AppodealRewardedEvents.CLOSED, () => finish(rewarded, rewarded ? undefined : "dismissed")));
      subscriptions.push(Appodeal.addEventListener(AppodealRewardedEvents.FAILED_TO_SHOW, () => finish(false, "failed")));
      timeout = setTimeout(() => finish(false, "timeout"), SHOW_TIMEOUT_MS);
      Appodeal.show(AppodealAdType.REWARDED_VIDEO, placement);
    });
  }

  async showInterstitial(placement: InterstitialAdPlacement) {
    if (await yandexRewardedAds.showInterstitial()) return true;
    return this.showAppodealInterstitial(placement);
  }

  showAppodealTestInterstitial = Platform.OS === "android" && Boolean(APP_KEY) &&
    process.env.EXPO_PUBLIC_APPODEAL_TEST_MODE === "true"
    ? () => this.showAppodealInterstitial("default")
    : undefined;

  private async showAppodealInterstitial(placement: string) {
    if (this.showingInterstitial) return false;
    this.showingInterstitial = true;
    try {
      if (!(await this.initializeAppodeal())) return false;
      return await this.loadAndShowAppodealInterstitial(placement);
    } finally {
      this.showingInterstitial = false;
    }
  }

  private async loadAndShowAppodealInterstitial(placement: string) {
    const loaded = await waitForLoaded(
      AppodealAdType.INTERSTITIAL,
      AppodealInterstitialEvents.LOADED,
      AppodealInterstitialEvents.FAILED_TO_LOAD,
    );
    if (!loaded) return false;

    return new Promise<boolean>((resolve) => {
      let shown = false;
      let settled = false;
      let timeout: ReturnType<typeof setTimeout>;
      const subscriptions: Subscription[] = [];
      const finish = (value: boolean) => {
        if (settled) return;
        settled = true;
        subscriptions.forEach((subscription) => subscription.remove());
        clearTimeout(timeout);
        resolve(value);
      };
      subscriptions.push(
        Appodeal.addEventListener(AppodealInterstitialEvents.SHOWN, () => {
          shown = true;
        }),
      );
      subscriptions.push(
        Appodeal.addEventListener(AppodealInterstitialEvents.CLOSED, () => finish(shown)),
      );
      subscriptions.push(
        Appodeal.addEventListener(AppodealInterstitialEvents.FAILED_TO_SHOW, () =>
          finish(false),
        ),
      );
      timeout = setTimeout(() => finish(false), SHOW_TIMEOUT_MS);
      Appodeal.show(AppodealAdType.INTERSTITIAL, placement);
    });
  }

  async showAppOpen() {
    return yandexRewardedAds.showAppOpen();
  }

  diagnostics(): AdsDiagnostics {
    return {
      configured: Boolean(APP_KEY),
      initialized: yandexRewardedAds.diagnostics().initialized,
      testMode: yandexRewardedAds.diagnostics().testMode,
      rewardedLoaded: yandexRewardedAds.diagnostics().rewardedLoaded,
      interstitialLoaded:
        this.initialized && Appodeal.isLoaded(AppodealAdType.INTERSTITIAL),
      sdkVersion: yandexRewardedAds.diagnostics().sdkVersion,
    };
  }
}

export const rewardedAds: RewardedAdProvider = new AppodealRewardedAdProvider();
