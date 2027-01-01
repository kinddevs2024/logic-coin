import { configureChatNotificationAccount } from "@/lib/chat-notification-sync";
import { notificationChatRoute } from "@/lib/notification-chat-route";
import { NativeDataCacheBoundary } from "@/components/native-data-cache-boundary";
import { ChatRuntime } from "@/components/chat/chat-runtime";
import { localizeBuiltIn } from "@/lib/localize-built-in";
import "react-native-reanimated";
import "../global.css";
import "@/lib/referral-attribution";

import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, router, useRootNavigationState, usePathname, useGlobalSearchParams } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AppearanceTransition } from "@/components/appearance-transition";
import { RaffleProvider } from "@/components/raffle-provider";
import { AuthErrorProvider } from "@/components/auth-error-dialog";
import { AppliedUpdateNotice } from "@/components/applied-update-notice";
import { AdRuntime } from "@/components/ad-runtime";
import { RewardBurst } from "@/components/reward-burst";
import { ContestRewardModal } from "@/components/contest-reward-modal";
import { RaffleWinNotice } from "@/components/raffle-win-notice";
import { WithdrawalApprovedModal } from "@/components/withdrawal-approved-modal";
import { ChallengeAdOffer } from "@/components/challenge-ad-offer";
import { WebAnalytics } from "@/components/web-analytics";
import { useGameProgressStore } from "@/games/progress-store";
import { useAppTheme } from "@/hooks/use-app-theme";
import { configureDailyReminder, syncPushNotifications, installNotificationHandlers, dismissInboxNotifications, startInboxNotificationSync } from "@/lib/notifications";
import { inboxApi } from "@/lib/api";
import { inboxNotificationIds } from "@/lib/inbox-notification-tray";
import { setPushStatus } from "@/lib/push-status";
import { NotificationInbox } from "@/components/notification-inbox";
import { useRevenueSync } from "@/lib/revenue-sync";
import { NOTICES_MS, useStartup } from "@/lib/active-startup";
import { useAppStore } from "@/store/app-store";

// Expo Router manages the native splash until the root view is available.
function dismissNativeSplash() {
  if (Platform.OS !== "web") void SplashScreen.hideAsync().catch(() => {});
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function RootLayout() {
  const theme = useAppTheme();
  const hydrated = useAppStore((state) => state.hydrated);
  const storageReadFailed = useAppStore((state) => state.storageReadFailed);
  const authMode = useAppStore((state) => state.authMode);
  const accessToken = useAppStore((state) => state.accessToken);
  const accountId = useAppStore((state) => state.user.id);
  useRevenueSync(hydrated && authMode === "authenticated" ? accountId : "", accessToken);
  const notificationsEnabled = useAppStore(
    (state) => state.notificationsEnabled,
  );
  const notificationTime = useAppStore((state) => state.notificationTime);
  const language = useAppStore((state) => state.language) ?? "uz";
  const [pushInbox, setPushInbox] = useState(false);
  const [pendingChat, setPendingChat] = useState<{ id: string; account: string } | null>(null);
  const closePendingChat = useCallback(() => setPendingChat(null), []);

  useEffect(() => {
    if (!hydrated) return;
    if (authMode !== "authenticated") {
      void configureChatNotificationAccount(null).catch(() => {});
      void dismissInboxNotifications().catch(() => {});
      return;
    }
    let disposed = false;
    if (Platform.OS === "web" && new URLSearchParams(window.location.search).get("notifications") === "1") {
      queueMicrotask(() => {
        if (disposed) return;
        setPushInbox(true);
        void (async () => {
          const url = new URL(window.location.href);
          const ids = inboxNotificationIds({ inboxId: url.searchParams.get("notificationId") });
          const state = useAppStore.getState();
          if (state.accessToken && ids.length) {
            await inboxApi.read(state.accessToken, ids);
            await dismissInboxNotifications(ids);
            await queryClient.invalidateQueries({ queryKey: ["unread-count", state.accessToken] });
          }
          url.searchParams.delete("notifications");
          url.searchParams.delete("notificationId");
          window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
        })().catch(() => {});
      });
    }
    let cleanup: (() => void) | undefined;
    void installNotificationHandlers(async (ids, conversationId, recipientId) => {
      const state = useAppStore.getState();
      if (recipientId && recipientId !== state.user.id) return;
      if (conversationId && state.user.id) {
        setPushInbox(false);
        setPendingChat({ id: conversationId, account: state.user.id });
        void dismissInboxNotifications(ids).catch(() => {});
        return; // The conversation marks messages read only after they are visible.
      }
      const legacyEvent = ids.find(id => id.startsWith("event:"));
      if (legacyEvent && state.accessToken) {
        const resolved = await inboxApi.target(state.accessToken, legacyEvent).catch(() => null);
        const current = useAppStore.getState();
        if (current.user.id !== state.user.id) return;
        if (resolved?.target) {
          setPushInbox(false);
          setPendingChat({ id: resolved.target.conversationId, account: state.user.id ?? "" });
          return;
        }
      }
      setPushInbox(true);
      if (state.accessToken && ids.length) {
        await inboxApi.read(state.accessToken, ids);
        await dismissInboxNotifications(ids);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["inbox", state.accessToken] }),
          queryClient.invalidateQueries({ queryKey: ["unread-count", state.accessToken] }),
        ]);
      }
    }, () => {
      const state = useAppStore.getState();
      if (state.accessToken) void syncPushNotifications({ accessToken: state.accessToken, enabled: state.notificationsEnabled, reminderTime: state.notificationTime }).catch(() => setPushStatus("error"));
    }).then(stop => { if (disposed) stop(); else cleanup = stop; }).catch(() => setPushStatus("error"));
    return () => { disposed = true; cleanup?.(); };
  }, [hydrated, authMode]);

  useEffect(() => {
    if (!hydrated || authMode !== "authenticated" || !accessToken || !accountId || !notificationsEnabled) return;
    let disposed = false, cleanup: (() => void) | undefined;
    void startInboxNotificationSync(accessToken, accountId).then(stop => {
      if (disposed) stop(); else cleanup = stop;
    }).catch(() => {});
    return () => { disposed = true; cleanup?.(); };
  }, [hydrated, authMode, accessToken, accountId, notificationsEnabled]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    // React Query observes browser focus by default. Native polling must pause
    // when Android is backgrounded and resume with the existing freshness rules.
    if (AppState.currentState !== null) {
      focusManager.setFocused(AppState.currentState === "active");
    }
    const subscription = AppState.addEventListener("change", (state) => {
      focusManager.setFocused(state === "active");
    });
    return () => {
      subscription.remove();
      focusManager.setFocused(undefined);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.dataset.theme = theme.mode;
      document.documentElement.style.colorScheme = theme.mode === "dark" ? "dark" : "light";
      document.body.style.backgroundColor = String(theme.background);
      // Browser chrome keeps the brand green, independently of the page theme.
      let browserTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!browserTheme) {
        browserTheme = document.createElement("meta");
        browserTheme.name = "theme-color";
        document.head.appendChild(browserTheme);
      }
      browserTheme.content = "#007A57";
    } else {
      void SystemUI.setBackgroundColorAsync(theme.background).catch(() => {});
    }
  }, [theme.background, theme.mode]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    // Restore the session as soon as React mounts. Images/fonts and third-party
    // scripts must not hold the entire app behind window.load or a fixed timer.
    void useAppStore.persist.rehydrate();
    void useGameProgressStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const frame = requestAnimationFrame(dismissNativeSplash);
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") dismissNativeSplash();
    });
    return () => {
      cancelAnimationFrame(frame);
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!storageReadFailed || Platform.OS === "web") return;
    let active = true;
    const showRecovery = () => {
      if (!active || !useAppStore.getState().storageReadFailed) return;
      const copy = ({
        ru: ["Не удалось открыть сохранённый вход", "Данные аккаунта остались на устройстве. Можно повторить загрузку или продолжить и войти заново.", "Продолжить", "Повторить"],
        uz: ["Saqlangan kirishni ochib bo‘lmadi", "Hisob ma’lumotlari qurilmada saqlangan. Qayta urinib ko‘ring yoki davom etib, hisobga qayta kiring.", "Davom etish", "Qayta urinish"],
        en: ["Couldn’t restore your sign-in", "Your saved data is still on this device. Retry or continue and sign in again.", "Continue", "Retry"],
      } as const)[language];
      Alert.alert(copy[0], copy[1], [
        { text: copy[2], style: "cancel" },
        { text: copy[3], onPress: () => { void Promise.resolve(useAppStore.persist.rehydrate()).then(showRecovery, showRecovery); } },
      ]);
    };
    showRecovery();
    return () => { active = false; };
  }, [language, storageReadFailed]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    document.title = "Logic Coin";
    const tg = (window as unknown as { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void } } }).Telegram?.WebApp;
    if (tg) {
      tg.ready?.();
      tg.expand?.();
    }
    const visualViewport = window.visualViewport;
    let lastViewportSize = "";
    const syncViewportSize = () => {
      const width = Math.round(visualViewport?.width ?? window.innerWidth);
      const height = Math.round(visualViewport?.height ?? window.innerHeight);
      const nextViewportSize = `${width}x${height}`;
      if (nextViewportSize === lastViewportSize) return;
      lastViewportSize = nextViewportSize;
      // Telegram can resize only visualViewport when its chrome collapses.
      // Notify React Native Web so games recalculate height-based layouts.
      window.dispatchEvent(new Event("resize"));
    };
    visualViewport?.addEventListener("resize", syncViewportSize);
    window.addEventListener("orientationchange", syncViewportSize);
    const firstSync = window.setTimeout(syncViewportSize, 120);
    const secondSync = window.setTimeout(syncViewportSize, 650);
    return () => {
      visualViewport?.removeEventListener("resize", syncViewportSize);
      window.removeEventListener("orientationchange", syncViewportSize);
      window.clearTimeout(firstSync);
      window.clearTimeout(secondSync);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.lang = language;
      const original = document.documentElement.dataset.sourceTitle ?? document.title;
      document.documentElement.dataset.sourceTitle = original;
      document.title = localizeBuiltIn(original, language);
      for (const meta of Array.from(document.querySelectorAll<HTMLMetaElement>('meta[property="og:image"], meta[property="og:image:secure_url"], meta[name="twitter:image"]'))) {
        try {
          const image = new URL(meta.dataset.sourceImage ?? meta.content, window.location.origin);
          meta.dataset.sourceImage ??= meta.content;
          if (image.pathname.includes("/api/v1/share/profile/")) image.searchParams.set("lang", language);
          else if (image.pathname.includes("/share/logic-coin-guide-") || image.pathname.includes("/api/v1/share/platform/")) image.pathname = `/api/v1/share/platform/${language}.jpg`;
          meta.content = image.toString();
        } catch { /* Preserve metadata from an unknown host or malformed URL. */ }
      }
      for (const meta of Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="description"], meta[property="og:title"], meta[property="og:description"], meta[name="twitter:title"], meta[name="twitter:description"]'))) {
        const source = meta.dataset.sourceCopy ?? meta.content;
        meta.dataset.sourceCopy = source;
        meta.content = localizeBuiltIn(source, language);
      }
    }
  }, [language]);

  useEffect(() => {
    if (Platform.OS !== "web" || !("serviceWorker" in navigator)) return;

    // The former shell worker could keep an old HTML document while its hashed
    // JS/CSS files had already been replaced by a new Vercel deployment. Clear
    // it once so production always loads one coherent deployment.
    void navigator.serviceWorker
      .getRegistrations()
      .then(async (registrations) => {
        await Promise.all(registrations.filter(registration => {
          const script = registration.active?.scriptURL || registration.waiting?.scriptURL || registration.installing?.scriptURL;
          return script && new URL(script).pathname !== "/push-sw.js";
        }).map((registration) => registration.unregister()));
        if ("caches" in globalThis) {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((key) => key.startsWith("logic-coin-shell-"))
              .map((key) => caches.delete(key)),
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hydrated || !authMode) return;
    const sync = async (requestPermission = false) => {
      if (authMode === "authenticated" && accessToken) {
        await syncPushNotifications({
          accessToken,
          enabled: notificationsEnabled,
          reminderTime: notificationTime,
          requestPermission,
          permissionOnEntry: requestPermission,
        });
      }
      await configureDailyReminder(notificationsEnabled, notificationTime, language);
    };
    void sync(Platform.OS !== "web").catch(() => setPushStatus("error"));
    const active = AppState.addEventListener("change", state => {
      if (state === "active") void sync().catch(() => setPushStatus("error"));
    });
    return () => active.remove();
  }, [
    accessToken,
    authMode,
    hydrated,
    language,
    notificationTime,
    notificationsEnabled,
  ]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }} onLayout={dismissNativeSplash}>
      <SafeAreaProvider>
        <NativeDataCacheBoundary client={queryClient}>
        <QueryClientProvider client={queryClient}>
          <AuthErrorProvider>
          <RaffleProvider>
          <StatusBar hidden={Platform.OS === "android"} style={theme.mode === "dark" ? "light" : "dark"} />
          <Stack
            screenOptions={{
              title: "Logic Coin",
              headerShown: false,
              animation: Platform.OS === "web" ? "fade" : "slide_from_right",
              contentStyle: { backgroundColor: theme.background },
            }}
          />
          <AppearanceTransition />
          <AdRuntime />
          <AppliedUpdateNotice />
          <ChatRuntime />
          <NotificationChatNavigation pending={pendingChat} onOpened={closePendingChat} />
          <RewardBurst />
          <ContestRewardModal />
          <DeferredNotices />
          <ChallengeAdOffer />
          {pushInbox && authMode === "authenticated" ? <NotificationInbox onClose={() => setPushInbox(false)} /> : null}
          <WebAnalytics />
          </RaffleProvider>
          </AuthErrorProvider>
        </QueryClientProvider>
        </NativeDataCacheBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function DeferredNotices() {
  const ready = useStartup(s => Platform.OS !== "android" || s.stage >= NOTICES_MS);
  return ready ? <><WithdrawalApprovedModal /><RaffleWinNotice /></> : null;
}

// Mount inside the cache boundary: neither cold-start notification replay nor
// a background tap may navigate before the restored account and Stack exist.
function NotificationChatNavigation({ pending, onOpened }: {
  pending: { id: string; account: string } | null;
  onOpened: () => void;
}) {
  const navigation = useRootNavigationState();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ chat?: string }>();
  const account = useAppStore(state => state.user.id);
  const country = useAppStore(state => state.user.countryCode);
  const token = useAppStore(state => state.accessToken);
  const auth = useAppStore(state => state.authMode);
  const [active, setActive] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => setActive(state === "active"));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (pending && pending.account !== account) { onOpened(); return; }
    const destination = notificationChatRoute(pending, { ready: Boolean(navigation?.key && country), active, authenticated: auth === "authenticated", account, token });
    if (!destination) return;
    if (pathname === "/messages" && params.chat === pending?.id) { onOpened(); return; }
    void queryClient.invalidateQueries({ queryKey: ["chat-list", token] });
    const frame = requestAnimationFrame(() => router.navigate(destination as never));
    // Auth/cache restoration may redirect the first navigation. Retain the
    // request until the destination confirms its actual route and parameters.
    const retry = setTimeout(() => router.navigate(destination as never), 700);
    return () => { cancelAnimationFrame(frame); clearTimeout(retry); };
  }, [pending, navigation?.key, country, active, auth, token, account, pathname, params.chat, onOpened]);
  return null;
}
