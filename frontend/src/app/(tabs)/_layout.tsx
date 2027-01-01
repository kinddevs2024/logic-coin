import { chatApi } from "@/lib/chat-api";
import { useUiCopy } from "@/components/localized-native";

/* eslint-disable react-hooks/immutability -- Reanimated shared values are mutable inside gesture worklets. */
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { Redirect, Tabs, useRouter, useGlobalSearchParams } from "expo-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
} from "react";
import {
  Platform,
  AppState,
  Keyboard,
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { NavigationGlass } from "@/components/navigation-glass";
import { radii } from "@/constants/theme";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useTranslation } from "@/hooks/use-translation";
import { ApiError, bootstrapApi } from "@/lib/api";
import { useAppStore } from "@/store/app-store";

type LogicTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const tabMeta: Record<
  string,
  {
    label:
      | "tabs.home"
      | "tabs.challenges"
      | "tabs.games"
      | "tabs.posts"
      | "tabs.messages";
    icon: ComponentProps<typeof Ionicons>["name"];
    activeIcon: ComponentProps<typeof Ionicons>["name"];
  }
> = {
  index: {
    label: "tabs.home",
    icon: "home-outline",
    activeIcon: "home",
  },
  challenges: {
    label: "tabs.challenges",
    icon: "flash-outline",
    activeIcon: "flash",
  },
  games: {
    label: "tabs.games",
    icon: "game-controller-outline",
    activeIcon: "game-controller",
  },
  posts: {
    label: "tabs.posts",
    icon: "newspaper-outline",
    activeIcon: "newspaper",
  },
  messages: {
    label: "tabs.messages",
    icon: "chatbubbles-outline",
    activeIcon: "chatbubbles",
  },
};

function LogicTabBar({ state, navigation }: LogicTabBarProps) {
  const params = useGlobalSearchParams<{chat?: string}>();
  const chatOpen = state.routes[state.index]?.name === "messages" && Boolean(params.chat);
  const { copyText } = useUiCopy();
  const theme = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isDesktop, isWeb } = useResponsiveLayout();
  const reduceMotion = useReducedMotion();
  const isAndroid = Platform.OS === "android";
  const chatToken = useAppStore(s => s.accessToken);
  const chatQuery = useQuery({ queryKey: ["chat-list", chatToken], enabled: Boolean(chatToken), queryFn: () => chatApi.list(chatToken!), staleTime: 60_000, refetchInterval: 60_000 });
  const chatUnread = chatQuery.data?.chats.reduce((sum, room) => sum + room.unread, 0) ?? 0;
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => { const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardOpen(true)), hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardOpen(false)); return () => { show.remove(); hide.remove(); }; }, []);
  const visibleRoutes = useMemo(
    () => state.routes.filter((route) => Boolean(tabMeta[route.name])),
    [state.routes],
  );
  const focusedRouteKey = state.routes[state.index]?.key;
  const activeIndex = Math.max(
    0,
    visibleRoutes.findIndex((route) => route.key === focusedRouteKey),
  );
  const [barSize, setBarSize] = useState({ width: 0, height: 0 });
  const lensPosition = useSharedValue(activeIndex);
  const lensMorph = useSharedValue(0);
  const lensSuspended = useRef(false);
  const dragOrigin = useSharedValue(activeIndex);
  const dragInProgress = useSharedValue(false);
  const lastDragEnd = useSharedValue(0);
  const mobileSlotWidth = Math.max(1, (barSize.width - 14) / visibleRoutes.length);
  const lensWidth = isDesktop ? Math.max(0, barSize.width - 18) : mobileSlotWidth;
  const lensHeight = isDesktop ? 70 : 48;

  const selectVisibleRoute = useCallback(
    (index: number) => {
      const route = visibleRoutes[index];
      if (!route) return;
      const focused = route.key === focusedRouteKey;
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      }
    },
    [focusedRouteKey, navigation, visibleRoutes],
  );

  const clearPointerFocus = useCallback(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  const animateHighlight = useCallback((target: number, resume: boolean) => {
    "worklet";
    if (reduceMotion) {
      lensPosition.value = target;
      lensMorph.value = 0;
      return;
    }
    if (resume && lensPosition.value === target) {
      if (lensMorph.value !== 0) lensMorph.value = withTiming(0, { duration: 330 });
      return;
    }
    if (!resume) lensMorph.value = 0;
    lensMorph.value = withSequence(
      withTiming(1, { duration: 145 }),
      withTiming(0, { duration: 330 }),
    );
    lensPosition.value = withSpring(target, {
      damping: 19,
      stiffness: 190,
      mass: 0.72,
      overshootClamping: false,
    });
  }, [lensMorph, lensPosition, reduceMotion]);

  useEffect(() => {
    if (isAndroid && (lensSuspended.current || AppState.currentState === "background")) return;
    runOnUI(animateHighlight)(activeIndex, false);
  }, [activeIndex, animateHighlight, isAndroid]);

  const resumeHighlight = useEffectEvent(() => {
    runOnUI(animateHighlight)(activeIndex, true);
  });

  useEffect(() => {
    if (!isAndroid) return;
    let blurred = false;
    let backgrounded = AppState.currentState === "background";
    const syncWindow = () => {
      // A full-screen overlay can take window focus without backgrounding the app.
      const suspended = blurred || backgrounded;
      if (lensSuspended.current === suspended) return;
      lensSuspended.current = suspended;
      if (suspended) {
        cancelAnimation(lensPosition);
        cancelAnimation(lensMorph);
      } else {
        resumeHighlight();
      }
    };
    const blur = AppState.addEventListener("blur", () => {
      blurred = true;
      syncWindow();
    });
    const focus = AppState.addEventListener("focus", () => {
      blurred = false;
      syncWindow();
    });
    const appState = AppState.addEventListener("change", (state) => {
      backgrounded = state !== "active";
      syncWindow();
    });
    syncWindow();
    return () => {
      blur.remove();
      focus.remove();
      appState.remove();
    };
  }, [isAndroid, lensMorph, lensPosition]);

  const dragGesture = Gesture.Pan()
        .minDistance(12)
        .onStart(() => {
          dragInProgress.value = true;
          dragOrigin.value = lensPosition.value;
          lensMorph.value = reduceMotion ? 0 : withTiming(0.64, { duration: 110 });
        })
        .onUpdate((event) => {
          const step = isDesktop ? 76 : mobileSlotWidth;
          const distance = isDesktop ? event.translationY : event.translationX;
          const next = dragOrigin.value + distance / Math.max(1, step);
          lensPosition.value = Math.max(
            0,
            Math.min(visibleRoutes.length - 1, next),
          );
          if (!reduceMotion) {
            lensMorph.value = Math.min(1, 0.56 + Math.abs(distance / step) * 0.34);
          }
        })
        .onEnd(() => {
          const target = Math.max(
            0,
            Math.min(visibleRoutes.length - 1, Math.round(lensPosition.value)),
          );
          lensPosition.value = reduceMotion
            ? target
            : withSpring(target, {
                damping: 18,
                stiffness: 205,
                mass: 0.7,
              });
          lensMorph.value = reduceMotion ? 0 : withTiming(0, { duration: 280 });
          runOnJS(selectVisibleRoute)(target);
          runOnJS(clearPointerFocus)();
        })
        .onFinalize((_event, success) => {
          // eslint-disable-next-line react-hooks/purity -- Gesture callback runs on pointer release, not during render.
          if (dragInProgress.value) lastDragEnd.value = Date.now();
          dragInProgress.value = false;
          if (!success) {
            lensPosition.value = reduceMotion ? activeIndex : withSpring(activeIndex, { damping: 22, stiffness: 240 });
          }
          lensMorph.value = reduceMotion ? 0 : withTiming(0, { duration: 260 });
        });

  const lensStyle = useAnimatedStyle(() => {
    const stretch = interpolate(
      lensMorph.value,
      [0, 1],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return {
      width: lensWidth,
      height: lensHeight,
      transform: [
        {
          translateX: isDesktop
            ? 0
            : lensPosition.value * mobileSlotWidth,
        },
        {
          translateY: isDesktop ? lensPosition.value * 76 : 0,
        },
        {
          scaleX: isDesktop ? 1 + stretch * 0.048 : 1 + stretch * 0.08,
        },
        {
          scaleY: 1 + stretch * 0.045,
        },
      ],
    };
  }, [isDesktop, lensWidth, lensHeight, mobileSlotWidth]);

  if (keyboardOpen || chatOpen) return null;
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabWrap,
        isDesktop
          ? styles.tabWrapDesktop
          : [
              styles.tabWrapMobile,
              { bottom: Math.max(12, insets.bottom + 8) },
            ],
      ]}
    >
      <GestureDetector gesture={dragGesture}>
        <View
          collapsable={false}
          accessibilityRole="tablist"
          aria-orientation={isDesktop ? "vertical" : "horizontal"}
          onLayout={({ nativeEvent: { layout } }) => setBarSize((current) =>
            current.width === layout.width && current.height === layout.height
              ? current : { width: layout.width, height: layout.height })}
          style={[
            styles.tabBar,
            isDesktop && styles.tabBarDesktop,
            {
              shadowColor: theme.shadow,
              ...(Platform.OS === "web" ? {boxShadow: `0 8px 32px ${String(theme.shadow)}24, 0 2px 6px ${String(theme.shadow)}0d`} : {}),
            },
          ]}
        >
        <NavigationGlass width={barSize.width} height={barSize.height} />
        {barSize.width > 0 ? (
          <Animated.View
            pointerEvents="none"
            testID={isAndroid ? "active-tab-highlight" : undefined}
            style={[
              styles.liquidLens,
              isDesktop && styles.liquidLensDesktop,
              lensStyle,
              { shadowColor: theme.primary, ...(Platform.OS === "web" ? {boxShadow: `0 2px 10px ${String(theme.primary)}22`} : {}) },
            ]}
          >
            <NavigationGlass variant="lens" width={lensWidth} height={lensHeight} />
          </Animated.View>
        ) : null}
        {visibleRoutes.map((route, index) => {
          const focused = activeIndex === index;
          const meta = tabMeta[route.name];
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={copyText(t(meta.label))}
              accessibilityState={{ selected: focused }}
              aria-selected={focused}
              {...(isWeb ? {
                tabIndex: focused ? 0 : -1,
                onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
                  const previous = isDesktop ? "ArrowUp" : "ArrowLeft";
                  const next = isDesktop ? "ArrowDown" : "ArrowRight";
                  let target: number;
                  if (event.key === previous) target = (index - 1 + visibleRoutes.length) % visibleRoutes.length;
                  else if (event.key === next) target = (index + 1) % visibleRoutes.length;
                  else if (event.key === "Home") target = 0;
                  else if (event.key === "End") target = visibleRoutes.length - 1;
                  else return;
                  event.preventDefault();
                  selectVisibleRoute(target);
                  event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus();
                },
              } : {})}
              onPress={() => {
                // RN Web can dispatch a synthetic click on the original tab
                // after its pointer was released at the end of a pan gesture.
                if (dragInProgress.value || Date.now() - lastDragEnd.value < 250) return;
                selectVisibleRoute(index);
              }}
              onPressIn={() => {
                if (focused && !reduceMotion) lensMorph.value = withTiming(1, { duration: 100 });
              }}
              onPressOut={() => {
                if (focused && !reduceMotion) lensMorph.value = withSpring(0, { damping: 18, stiffness: 220 });
              }}
              onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
              style={({ pressed }) => [
                styles.tab,
                isDesktop && styles.tabDesktop,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Animated.View
                style={[styles.tabContent, focused && styles.tabContentActive]}
              >
                <Ionicons
                  name={focused ? meta.activeIcon : meta.icon}
                  size={26}
                  color={String(focused ? theme.primary : theme.textMuted)}
                />
                {route.name === "messages" && chatUnread > 0 ? <View style={{ position: "absolute", top: -3, right: 3, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, alignItems: "center", justifyContent: "center", backgroundColor: theme.primary }}><AppText style={{ fontSize: 9, lineHeight: 12, color: theme.onPrimary }}>{chatUnread > 99 ? "99+" : chatUnread}</AppText></View> : null}
              </Animated.View>
            </Pressable>
          );
        })}
        </View>
      </GestureDetector>
    </View>
  );
}

export default function TabsLayout() {
  const router = useRouter();
  const hydrated = useAppStore((state) => state.hydrated);
  const authMode = useAppStore((state) => state.authMode);
  const accessToken = useAppStore((state) => state.accessToken);
  const user = useAppStore((state) => state.user);
  const postAuthLanguageUserId = useAppStore((state) => state.postAuthLanguageUserId);
  const syncBootstrap = useAppStore((state) => state.syncBootstrap);
  const logout = useAppStore((state) => state.logout);
  const bootstrap = useQuery({
    queryKey: ["bootstrap", accessToken],
    enabled: authMode === "authenticated" && Boolean(accessToken) && (user.role === "admin" || Boolean(user.countryCode)),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: () => bootstrapApi.get(accessToken!),
  });

  useEffect(() => {
    if (bootstrap.data) {
      syncBootstrap(bootstrap.data);
    }
  }, [bootstrap.data, syncBootstrap]);

  useEffect(() => {
    if (
      bootstrap.error instanceof ApiError &&
      bootstrap.error.status === 401
    ) {
      logout();
      router.replace("/login");
    }
  }, [bootstrap.error, logout, router]);

  if (!hydrated) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator />
      </View>
    );
  }
  if (authMode !== "authenticated" || !accessToken) {
    return <Redirect href="/login" />;
  }
  if (user.role !== "admin" && !user.countryCode) {
    return <Redirect href={postAuthLanguageUserId === user.id ? "/country" : "/language"} />;
  }

  return (
    <Tabs
      tabBar={(props) => <LogicTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        freezeOnBlur: Platform.OS !== "web",
        animation: Platform.OS === "android" ? "none" : Platform.OS === "web" ? "fade" : "shift",
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: "transparent" },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="games" />
      <Tabs.Screen name="challenges" />
      <Tabs.Screen name="posts" />
      <Tabs.Screen name="messages" />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="tasks" options={{ href: null }} />
      <Tabs.Screen name="bonuses" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabWrap: {
    position: "absolute",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  tabWrapMobile: {
    left: 0,
    right: 0,
  },
  tabBar: {
    width: "100%",
    maxWidth: 520,
    minHeight: 58,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 6, paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    overflow: "visible",
    ...(Platform.OS === "web" ? ({ touchAction: "none" } as unknown as ViewStyle) : null),
  },
  tabBarDesktop: {
    width: 110,
    maxWidth: 110,
    minHeight: 0,
    borderRadius: 38,
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: "column",
    gap: 6,
  },
  liquidLens: {
    position: "absolute",
    left: 6,
    top: 4,
    zIndex: 0,
    borderRadius: radii.pill,
    shadowOpacity: 0.14,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 2 },
    ...(Platform.OS === "web"
      ? ({

        } as ViewStyle)
      : null),
  },
  liquidLensDesktop: {
    left: 8,
    top: 8,
  },
  tab: {
    flex: 1,
    height: 48,
    minHeight: 48,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 3,
    overflow: "hidden",
    zIndex: 1,
    ...(Platform.OS === "web"
      ? ({ outlineStyle: "none" } as unknown as ViewStyle)
      : null),
  },
  tabDesktop: {
    flex: 0,
    width: "100%",
    height: 70,
    minHeight: 70,
    borderRadius: 30,
    paddingHorizontal: 6,
  },
  tabContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabContentActive: { transform: [{ scale: 1.04 }] },
  tabWrapDesktop: {
    left: 18,
    width: 110,
    top: 20,
    bottom: 20,
    justifyContent: "center",
    paddingHorizontal: 0,
  },
  adOfferBackdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(16,37,27,0.52)" },
  adOfferCard: { width: "100%", maxWidth: 360, alignItems: "center", borderRadius: 32, padding: 24, overflow: "hidden" },
  adOfferIcon: { width: 58, height: 58, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#007A57" },
  adOfferTitle: { marginTop: 16, color: "#153B2B", fontSize: 23, fontWeight: "900" },
  adOfferText: { marginTop: 8, color: "#526C5C", fontSize: 14, lineHeight: 20, fontWeight: "600", textAlign: "center" },
  adOfferPrimary: { marginTop: 20, width: "100%", minHeight: 54, borderRadius: 18, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#007A57" },
  adOfferPrimaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900" },
  adOfferSkip: { paddingHorizontal: 18, paddingVertical: 13 },
  adOfferSkipText: { color: "#526C5C", fontSize: 13, fontWeight: "800" },
});
