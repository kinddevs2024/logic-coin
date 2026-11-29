import { chatApi } from "@/lib/chat-api";
import { useUiCopy } from "@/components/localized-native";

/* eslint-disable react-hooks/immutability -- Reanimated shared values are mutable inside gesture worklets. */
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { Link, Redirect, Tabs, useRouter, useGlobalSearchParams } from "expo-router";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type PropsWithChildren,
} from "react";
import {
  Platform,
  AppState,
  Keyboard,
  ActivityIndicator,
  Pressable,
  Image,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { createStore, useStore, type StoreApi } from "zustand";

import { AndroidTabBar, type FoldedTabs } from "@/components/android-tab-bar";
import { AppText } from "@/components/app-text";
import { GlassSurface } from "@/components/glass-surface";
import { NavigationGlass } from "@/components/navigation-glass";
import { NavigationBarScrollContext, NavigationBlurScene, TabScrollResetContext, useAndroidNavigationReducedMotion } from "@/components/navigation-blur-target";
import { radii } from "@/constants/theme";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useTranslation } from "@/hooks/use-translation";
import { ApiError, bootstrapApi } from "@/lib/api";
import { useAppStore } from "@/store/app-store";

type LogicTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];
type ScreenLayout = NonNullable<ComponentProps<typeof Tabs>["screenLayout"]>;
type TabArrival = { lastTab: string | null; resetTab: string | null; generation: number };
const screenOptions: NonNullable<ComponentProps<typeof Tabs>["screenOptions"]> = {
  headerShown: false,
  freezeOnBlur: Platform.OS !== "web",
  animation: Platform.OS === "android" ? "none" : Platform.OS === "web" ? "fade" : "shift",
  tabBarHideOnKeyboard: true,
  sceneStyle: { backgroundColor: "transparent" },
};

const tabLensSpring = { damping: 19, stiffness: 190, mass: 0.72, overshootClamping: false };

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.kinddevs.logiccoin";
const tabMeta: Record<
  string,
  {
    label:
      | "tabs.home"
      | "tabs.challenges"
      | "tabs.games"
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
  messages: {
    label: "tabs.messages",
    icon: "chatbubbles-outline",
    activeIcon: "chatbubbles",
  },
};

function LogicTabBar({ state, navigation }: LogicTabBarProps) {
  const params = useGlobalSearchParams<{chat?: string}>();
  const chatOpen = state.routes[state.index]?.name === "messages" && Boolean(params.chat);
  const { copyText, copyContent } = useUiCopy();
  const theme = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isDesktop, isWeb } = useResponsiveLayout();
  const reduceMotion = useReducedMotion();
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
  const dragOrigin = useSharedValue(activeIndex);
  const dragInProgress = useSharedValue(false);
  const lastDragEnd = useSharedValue(0);
  const mobileSlotWidth = Math.max(1, (barSize.width - 14) / visibleRoutes.length);
  const lensWidth = isDesktop ? Math.max(0, barSize.width - 18) : mobileSlotWidth;
  const lensHeight = isDesktop ? 70 : 60;
  const isAndroid = Platform.OS === "android";
  const [interruptedRouteKey, setInterruptedRouteKey] = useState<string>();
  const showSettledLens = isAndroid && interruptedRouteKey === focusedRouteKey;
  const androidWindowFocused = useRef(true);
  const requestedLensIndex = useRef<number | null>(null);
  const lastTabPress = useRef<{ index: number; native: boolean; at: number }>(null);
  const windowCanAnimateLens = useSharedValue(true);
  const androidLensPreview = useSharedValue(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const syncIndicator = (focused: boolean) => {
      if (androidWindowFocused.current === focused) return;
      androidWindowFocused.current = focused;
      windowCanAnimateLens.value = focused;
      androidLensPreview.value = false;
      lastTabPress.current = null;
      requestedLensIndex.current = null;
      setInterruptedRouteKey(focusedRouteKey);
      cancelAnimation(lensPosition);
      cancelAnimation(lensMorph);
      lensPosition.value = activeIndex;
      lensMorph.value = 0;
      dragOrigin.value = activeIndex;
      dragInProgress.value = false;
    };
    const focus = AppState.addEventListener("focus", () => syncIndicator(true));
    const blur = AppState.addEventListener("blur", () => syncIndicator(false));
    const appState = AppState.addEventListener("change", state => syncIndicator(state === "active"));
    return () => {
      focus.remove();
      blur.remove();
      appState.remove();
    };
  }, [activeIndex, androidLensPreview, dragInProgress, dragOrigin, focusedRouteKey, lensMorph, lensPosition, windowCanAnimateLens]);

  useEffect(() => {
    if (interruptedRouteKey && interruptedRouteKey !== focusedRouteKey) {
      setInterruptedRouteKey(undefined);
    }
  }, [focusedRouteKey, interruptedRouteKey]);

  const animateLensTo = useCallback((index: number) => {
    if (reduceMotion) {
      lensPosition.value = index;
      lensMorph.value = 0;
      return;
    }
    lensMorph.value = 0;
    lensMorph.value = withSequence(
      withTiming(1, { duration: 145 }),
      withTiming(0, { duration: 330 }),
    );
    lensPosition.value = withSpring(index, tabLensSpring);
  }, [lensMorph, lensPosition, reduceMotion]);

  const selectVisibleRoute = useCallback(
    (index: number, native = false) => {
      if (isAndroid && !androidWindowFocused.current) return;
      if (isAndroid) {
        // A native tap and Pressable can report the same touch. Keep
        // Pressable available for accessibility and keyboard activation.
        const at = Date.now();
        const previous = lastTabPress.current;
        if (previous?.index === index && previous.native !== native && at - previous.at < 200) {
          if (native && requestedLensIndex.current === null) androidLensPreview.value = false;
          return;
        }
        lastTabPress.current = { index, native, at };
      }
      const route = visibleRoutes[index];
      if (!route) return;
      const focused = route.key === focusedRouteKey;
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        if (isAndroid && (native || !showSettledLens)) {
          requestedLensIndex.current = index;
          if (!native) animateLensTo(index);
        }
        navigation.navigate(route.name, route.params);
      } else if (native) {
        androidLensPreview.value = false;
        animateLensTo(activeIndex);
      }
    },
    [activeIndex, androidLensPreview, animateLensTo, focusedRouteKey, isAndroid, navigation, showSettledLens, visibleRoutes],
  );

  const clearPointerFocus = useCallback(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  useEffect(() => {
    androidLensPreview.value = false;
    if (requestedLensIndex.current === activeIndex) {
      requestedLensIndex.current = null;
      return;
    }
    requestedLensIndex.current = null;
    animateLensTo(activeIndex);
  }, [activeIndex, androidLensPreview, animateLensTo]);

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
          if (!dragInProgress.value) return;
          const target = Math.max(
            0,
            Math.min(visibleRoutes.length - 1, Math.round(lensPosition.value)),
          );
          // The preview follows the finger. After release, only the router's
          // focused route can commit the indicator to a different tab.
          lensPosition.value = reduceMotion
            ? activeIndex
            : withSpring(activeIndex, {
                damping: 18,
                stiffness: 205,
                mass: 0.7,
              });
          lensMorph.value = reduceMotion ? 0 : withTiming(0, { duration: 280 });
          runOnJS(selectVisibleRoute)(target);
          runOnJS(clearPointerFocus)();
        })
        .onFinalize((_event, success) => {
          if (!dragInProgress.value) return;
          // eslint-disable-next-line react-hooks/purity -- Gesture callback runs on pointer release, not during render.
          lastDragEnd.value = Date.now();
          dragInProgress.value = false;
          if (!success) {
            lensPosition.value = reduceMotion ? activeIndex : withSpring(activeIndex, { damping: 22, stiffness: 240 });
          }
          lensMorph.value = reduceMotion ? 0 : withTiming(0, { duration: 260 });
        });

  const tapGesture = Gesture.Tap()
    .maxDuration(260)
    .maxDistance(12)
    .onEnd((event, success) => {
      if (!success || !windowCanAnimateLens.value || event.x < 7 || event.x >= barSize.width - 7) return;
      const index = Math.min(visibleRoutes.length - 1, Math.floor((event.x - 7) / mobileSlotWidth));
      if (index !== activeIndex && !reduceMotion) {
        androidLensPreview.value = true;
        lensMorph.value = withSequence(
          withTiming(1, { duration: 145 }),
          withTiming(0, { duration: 330 }),
        );
        lensPosition.value = withSpring(index, tabLensSpring);
      }
      runOnJS(selectVisibleRoute)(index, true);
    });
  const gesture = isAndroid && !isDesktop && barSize.width > 0 ? Gesture.Race(dragGesture, tapGesture) : dragGesture;
  const settledLensStyle = useAnimatedStyle(() => ({ opacity: androidLensPreview.value ? 0 : 1 }));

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
      opacity: showSettledLens && !androidLensPreview.value ? 0 : 1,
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
          scaleX: isDesktop ? 1 + stretch * 0.025 : 1 + stretch * 0.08,
        },
        {
          scaleY: isDesktop ? 1 + stretch * 0.08 : 1 + stretch * 0.025,
        },
      ],
    };
  }, [isDesktop, lensWidth, lensHeight, mobileSlotWidth, showSettledLens]);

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
      <GestureDetector gesture={gesture}>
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
        {showSettledLens && barSize.width > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.liquidLens,
              isDesktop ? { left: 8, top: 8 + activeIndex * 76 } : { left: 6 + activeIndex * mobileSlotWidth },
              { width: lensWidth, height: lensHeight },
              settledLensStyle,
            ]}
          >
            <NavigationGlass variant="lens" width={lensWidth} height={lensHeight} />
          </Animated.View>
        ) : null}
        {barSize.width > 0 ? (
          <Animated.View
            pointerEvents="none"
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
                // Web may dispatch a synthetic click after a pan. Native
                // gesture recognition cancels the press without reading UI-thread state.
                if (isWeb && (dragInProgress.value || Date.now() - lastDragEnd.value < 250)) return;
                selectVisibleRoute(index);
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
                  size={22}
                  color={String(focused ? theme.primary : theme.textMuted)}
                />
                {route.name === "messages" && chatUnread > 0 ? <View style={{ position: "absolute", top: -3, right: 3, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, alignItems: "center", justifyContent: "center", backgroundColor: theme.primary }}><AppText style={{ fontSize: 9, lineHeight: 12, color: theme.onPrimary }}>{chatUnread > 99 ? "99+" : chatUnread}</AppText></View> : null}
                <AppText
                  variant="caption"
                  color={String(focused ? theme.primary : theme.textMuted)}
                  numberOfLines={1}
                  style={[styles.tabLabel, focused && styles.activeLabel, focused && {textShadowColor: `${String(theme.primary)}33`}]}
                >
                  {copyContent(t(meta.label))}
                </AppText>
              </Animated.View>
            </Pressable>
          );
        })}
        </View>
      </GestureDetector>
      {isDesktop && isWeb ? (
        <Link href={PLAY_STORE_URL} target="_blank" asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={copyText("Скачать Logic Coin в Google Play")}
            accessibilityHint={copyText("Откроет страницу приложения в новой вкладке")}
            style={({ pressed }) => [
              styles.playStoreLink,
              pressed && styles.playStoreLinkPressed,
            ]}
          >
            <Image
              source={require("../../../assets/store/google-play-ru.png")}
              resizeMode="contain"
              style={styles.playStoreBadge}
            />
          </Pressable>
        </Link>
      ) : null}
    </View>
  );
}

export default function TabsLayout() {
  const router = useRouter();
  const { isTablet } = useResponsiveLayout();
  const useHandsetBar = Platform.OS === "android" && !isTablet;
  const reducedMotion = useAndroidNavigationReducedMotion(useHandsetBar);
  const [foldedTabs] = useState(() => createStore<Record<string, boolean>>(() => ({})));
  const [tabArrival] = useState(() => createStore<TabArrival>(() => ({
    lastTab: null, resetTab: null, generation: 0,
  })));
  const tabBar = useCallback((props: LogicTabBarProps) => {
    const active = props.state.routes[props.state.index];
    return (
      <>
        <TabArrivalObserver tabArrival={tabArrival} tabKey={tabMeta[active?.name] ? active.key : null} />
        {useHandsetBar
          ? <AndroidTabBar {...props} foldedTabs={foldedTabs} reducedMotion={reducedMotion} />
          : <LogicTabBar {...props} />}
      </>
    );
  }, [foldedTabs, reducedMotion, tabArrival, useHandsetBar]);
  const screenLayout = useCallback<ScreenLayout>(({ children, route }) => (
    <NavigationBlurScene fadeOnFocus={useHandsetBar} reducedMotion={useHandsetBar ? reducedMotion : undefined}>
      <TabScrollContext
        foldedTabs={useHandsetBar && tabMeta[route.name] ? foldedTabs : null}
        tabArrival={tabArrival}
        routeKey={route.key}
      >
        {children}
      </TabScrollContext>
    </NavigationBlurScene>
  ), [foldedTabs, reducedMotion, tabArrival, useHandsetBar]);
  const hydrated = useAppStore((state) => state.hydrated);
  const authMode = useAppStore((state) => state.authMode);
  const accessToken = useAppStore((state) => state.accessToken);
  const userId = useAppStore((state) => state.user.id);
  const role = useAppStore((state) => state.user.role);
  const countryCode = useAppStore((state) => state.user.countryCode);
  const postAuthLanguageUserId = useAppStore((state) => state.postAuthLanguageUserId);
  const syncBootstrap = useAppStore((state) => state.syncBootstrap);
  const logout = useAppStore((state) => state.logout);
  const bootstrap = useQuery({
    queryKey: ["bootstrap", accessToken],
    enabled: authMode === "authenticated" && Boolean(accessToken) && (role === "admin" || Boolean(countryCode)),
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
  if (role !== "admin" && !countryCode) {
    return <Redirect href={postAuthLanguageUserId === userId ? "/country" : "/language"} />;
  }

  return (
    <Tabs tabBar={tabBar} screenLayout={screenLayout} screenOptions={screenOptions}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="challenges" />
      <Tabs.Screen name="games" />
      <Tabs.Screen name="messages" />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="tasks" options={{ href: null }} />
      <Tabs.Screen name="bonuses" options={{ href: null }} />
    </Tabs>
  );
}

function TabArrivalObserver({ tabArrival, tabKey }: { tabArrival: StoreApi<TabArrival>; tabKey: string | null }) {
  useLayoutEffect(() => {
    tabArrival.setState(current => {
      if (tabKey === null) return current.resetTab === null ? current : { ...current, resetTab: null };
      if (tabKey === current.lastTab) return current;
      return {
        lastTab: tabKey,
        resetTab: current.lastTab === null ? null : tabKey,
        generation: current.generation + 1,
      };
    }, true);
  }, [tabArrival, tabKey]);
  return null;
}

function TabScrollContext({ foldedTabs, tabArrival, routeKey, children }: PropsWithChildren<{
  foldedTabs: FoldedTabs | null;
  tabArrival: StoreApi<TabArrival>;
  routeKey: string;
}>) {
  const resetGeneration = useStore(tabArrival, arrival => arrival.resetTab === routeKey ? arrival.generation : null);
  const onScroll = useCallback((offset: number) => {
    if (!foldedTabs) return;
    const folded = offset > 12;
    foldedTabs.setState(values => Boolean(values[routeKey]) === folded ? values : { ...values, [routeKey]: folded }, true);
  }, [foldedTabs, routeKey]);
  return (
    <TabScrollResetContext.Provider value={resetGeneration}>
      <NavigationBarScrollContext.Provider value={foldedTabs ? onScroll : null}>{children}</NavigationBarScrollContext.Provider>
    </TabScrollResetContext.Provider>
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
    minHeight: 74,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "transparent",
    padding: 6,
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
    padding: 8,
    flexDirection: "column",
    gap: 6,
  },
  liquidLens: {
    position: "absolute",
    left: 6,
    top: 6,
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
    height: 60,
    minHeight: 60,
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
  tabLabel: { fontSize: 11, lineHeight: 15, fontWeight: "600" },
  activeLabel: {
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  tabWrapDesktop: {
    left: 18,
    width: 110,
    top: 20,
    bottom: 20,
    justifyContent: "center",
    paddingHorizontal: 0,
  },
  playStoreLink: {
    position: "absolute",
    left: -6,
    bottom: 0,
    width: 122,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    ...(Platform.OS === "web"
      ? ({
          outlineStyle: "none",
          transition: "transform 160ms ease, opacity 160ms ease",
        } as unknown as ViewStyle)
      : null),
  },
  playStoreLinkPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
  playStoreBadge: {
    width: 118,
    height: 46,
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
