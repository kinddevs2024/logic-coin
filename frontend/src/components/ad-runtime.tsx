import { notificationOpenRecently } from "@/lib/notification-open";
import { useRafflePause } from "./raffle-provider";
import { useCallback, useEffect, useRef } from "react";
import { useGlobalSearchParams, usePathname } from "expo-router";
import { AppState, Platform, type AppStateStatus } from "react-native";

import { adNavigationKey, createNavigationAdCounter, isAdNavigationScreen, shouldShowNavigationAd, subscribeProfileAdNavigation } from "@/lib/ad-navigation";
import { APP_OPEN_BACKGROUND_MS } from "@/lib/ad-pressure";
import { ADS_INIT_MS, BACKUP_ADS_MS, INTERSTITIAL_MS, REWARDED_MS, REWARD_OFFER_MS, startup, useStartup } from "@/lib/active-startup";

import { rewardedAds } from "@/lib/rewarded-ad";
import { useAppStore } from "@/store/app-store";

export function AdRuntime() {
  const rafflePaused = useRafflePause();
  const pathname = usePathname();
  const { chat } = useGlobalSearchParams<{ chat?: string | string[] }>();
  const navigationKey = adNavigationKey(pathname, chat);
  const currentPath = useRef(pathname);
  useEffect(() => { currentPath.current = pathname; }, [pathname]);
  const previousPath = useRef<string | null>(null);
  const navigationCounter = useRef(createNavigationAdCounter());
  const navigationShowing = useRef(false);
  const startupAttempted = useRef(false);
  const hydrated = useAppStore((state) => state.hydrated);
  const authMode = useAppStore((state) => state.authMode);
  const userId = useAppStore((state) => state.user.id);
  const session = !hydrated ? "" : authMode === "guest" ? "guest" : authMode === "authenticated" ? userId ?? "" : "";
  const canInitialize = useStartup(s => Platform.OS !== "android" || (s.account === session && s.stage >= ADS_INIT_MS));
  const warmInterstitial = useStartup(s => s.account === session && s.stage >= INTERSTITIAL_MS);
  const warmBackup = useStartup(s => s.account === session && s.stage >= BACKUP_ADS_MS);
  const warmRewarded = useStartup(s => s.account === session && s.stage >= REWARDED_MS);
  useEffect(() => {
    if (warmInterstitial) void rewardedAds.preload?.("interstitial").catch(() => {});
  }, [warmInterstitial]);
  useEffect(() => {
    if (warmBackup) void rewardedAds.preload?.("backup").catch(() => {});
  }, [warmBackup]);
  useEffect(() => {
    if (warmRewarded) void rewardedAds.preload?.("rewarded").catch(() => {});
  }, [warmRewarded]);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const update = (state: AppStateStatus | null) => startup.session(session, state === "active");
    update(AppState.currentState);
    const events = AppState.addEventListener("change", update);
    return () => { events.remove(); startup.session("", false); };
  }, [session]);
  const requestNavigationAd = useCallback(async () => {
    if (navigationShowing.current || AppState.currentState !== "active" || notificationOpenRecently()) return;
    navigationShowing.current = true;
    try {
      if (await rewardedAds.showInterstitial("navigation-frequency")) navigationCounter.current.shown();
    } catch { /* An unavailable ad never blocks navigation. Retry at a later boundary. */ }
    finally { navigationShowing.current = false; }
  }, []);

  useEffect(() => {
    previousPath.current = null;
    navigationCounter.current.reset();
  }, [userId, authMode]);

  useEffect(() => {
    if (!canInitialize || !hydrated || !authMode) return;
    if (authMode === "authenticated" && !userId) return;
    void rewardedAds
      .initialize(userId)
      .catch(() => false);
  }, [authMode, canInitialize, hydrated, userId]);

  useEffect(() => {
    if (Platform.OS === "web" || !canInitialize || !hydrated || authMode !== "authenticated" || !userId || rafflePaused || !isAdNavigationScreen(pathname) || startupAttempted.current) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void rewardedAds.initialize(userId).then(async ready => {
        if (!ready || cancelled || AppState.currentState !== "active") return;
        startupAttempted.current = true;
        if (notificationOpenRecently() || startup.useStatus.getState().stage >= REWARD_OFFER_MS) return;
        await rewardedAds.showAppOpen();
      }).catch(() => false);
    }, 2000);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [authMode, canInitialize, hydrated, pathname, rafflePaused, userId]);

  useEffect(() => {
    if (!hydrated || authMode !== "authenticated") { previousPath.current = null; navigationCounter.current.reset(); return; }
    const previous = previousPath.current;
    previousPath.current = navigationKey;
    if (rafflePaused || notificationOpenRecently() || !shouldShowNavigationAd(previous, navigationKey)) return;
    if (navigationCounter.current.advance()) void requestNavigationAd();
  }, [authMode, hydrated, navigationKey, rafflePaused, requestNavigationAd]);

  useEffect(() => subscribeProfileAdNavigation(() => {
    if (!hydrated || authMode !== "authenticated" || rafflePaused) return;
    if (navigationCounter.current.advance()) void requestNavigationAd();
  }), [authMode, hydrated, rafflePaused, requestNavigationAd]);

  useEffect(() => {
    if (!hydrated || !authMode || authMode === "guest") return;
    let previousState: AppStateStatus | null = AppState.currentState;
    let resumeTimer: ReturnType<typeof setTimeout> | undefined;
    let backgroundAt: number | null = null;
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background" && backgroundAt === null) backgroundAt = Date.now();
      if ((previousState === "inactive" || previousState === "background") && nextState === "active") {
        const elapsed = backgroundAt === null ? 0 : Date.now() - backgroundAt;
        backgroundAt = null;
        if (!rafflePaused && isAdNavigationScreen(currentPath.current) && elapsed >= APP_OPEN_BACKGROUND_MS) {
          if (resumeTimer) clearTimeout(resumeTimer);
          resumeTimer = setTimeout(() => { if (AppState.currentState === "active" && !notificationOpenRecently()) void rewardedAds.showAppOpen().catch(() => false); }, 500);
        }
      }
      previousState = nextState;
    });
    return () => { subscription.remove(); if (resumeTimer) clearTimeout(resumeTimer); };
  }, [authMode, hydrated, rafflePaused]);

  return null;
}
