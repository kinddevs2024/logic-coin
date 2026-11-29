import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { Tabs, useGlobalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { AppState, I18nManager, Keyboard, Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore, type StoreApi } from "zustand";

import { AppText } from "@/components/app-text";
import { useUiCopy } from "@/components/localized-native";
import type { ThemeTokens } from "@/constants/theme";
import { translate, type TranslationKey } from "@/constants/translations";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { chatApi } from "@/lib/chat-api";
import { useAppStore } from "@/store/app-store";

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];
export type FoldedTabs = StoreApi<Record<string, boolean>>;
type TabMeta = { label: TranslationKey; icon: ComponentProps<typeof Ionicons>["name"] };

const destinations: Readonly<Record<string, TabMeta>> = {
  index: { label: "tabs.home", icon: "home-outline" },
  challenges: { label: "tabs.challenges", icon: "flash-outline" },
  games: { label: "tabs.games", icon: "game-controller-outline" },
  messages: { label: "tabs.messages", icon: "chatbubbles-outline" },
};

const barHeight = 68;
const innerInset = 4;
const direction = I18nManager.isRTL ? -1 : 1;
const settle = { duration: 130, easing: Easing.out(Easing.cubic) };

function countUnread({ chats }: Awaited<ReturnType<typeof chatApi.list>>) {
  return chats.reduce((total, chat) => total + chat.unread, 0);
}

export function AndroidTabBar({ state, navigation, foldedTabs, reducedMotion }: TabBarProps & {
  foldedTabs: FoldedTabs;
  reducedMotion: boolean;
}) {
  const { chat } = useGlobalSearchParams<{ chat?: string }>();
  const { copyText, language } = useUiCopy();
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useResponsiveLayout();
  const token = useAppStore(s => s.accessToken);
  const { data: unread = 0 } = useQuery({
    queryKey: ["chat-list", token], enabled: Boolean(token), queryFn: () => chatApi.list(token!),
    staleTime: 60_000, refetchInterval: 60_000, select: countUnread,
  });
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const windowFocused = useRef(true);
  const route = state.routes[state.index];
  const routes = useMemo(() => state.routes.filter(item => Boolean(destinations[item.name])), [state.routes]);
  const routeCount = routes.length;
  const activeIndex = Math.max(0, routes.findIndex(item => item.key === route.key));
  const folded = useStore(foldedTabs, values => Boolean(values[route.key]));
  const expandedWidth = Math.max(barHeight, Math.min(500, width - insets.left - insets.right) - 40);
  const slotWidth = (expandedWidth - innerInset * 2) / Math.max(1, routeCount);
  const position = useSharedValue(activeIndex);
  const committed = useSharedValue(activeIndex);
  const pressed = useSharedValue(0);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardOpen(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    committed.set(activeIndex);
    position.set(reducedMotion || folded ? activeIndex : withTiming(activeIndex, settle));
    pressed.set(0);
  }, [activeIndex, committed, folded, position, pressed, reducedMotion]);

  useEffect(() => {
    const sync = (focused: boolean) => {
      windowFocused.current = focused;
      cancelAnimation(position);
      cancelAnimation(pressed);
      position.set(committed.get());
      pressed.set(0);
    };
    const focus = AppState.addEventListener("focus", () => sync(true));
    const blur = AppState.addEventListener("blur", () => sync(false));
    const lifecycle = AppState.addEventListener("change", current => sync(current === "active"));
    return () => { focus.remove(); blur.remove(); lifecycle.remove(); };
  }, [committed, position, pressed]);

  const select = useCallback((key: string) => {
    const { routes, index } = navigation.getState();
    const destination = routes.find(item => item.key === key);
    const event = destination && windowFocused.current
      ? navigation.emit({ type: "tabPress", target: key, canPreventDefault: true }) : null;
    if (destination && event && !event.defaultPrevented && routes[index].key !== key) {
      navigation.navigate(destination.name, destination.params);
      return;
    }
    const current = committed.get();
    position.set(reducedMotion ? current : withTiming(current, settle));
  }, [committed, navigation, position, reducedMotion]);

  const routeKeys = useMemo(() => routes.map(item => item.key), [routes]);
  const selectIndex = useCallback((index: number) => {
    const key = routeKeys[index];
    if (key) select(key);
  }, [routeKeys, select]);

  const pan = useMemo(() => Gesture.Pan().enabled(!folded && routeCount > 1)
    .activeOffsetX([-9, 9]).failOffsetY([-18, 18]).maxPointers(1)
    .onStart(() => {
      cancelAnimation(position);
      pressed.set(reducedMotion ? 0 : withTiming(1, { duration: 85 }));
    })
    .onChange(event => {
      const current = position.get();
      const delta = direction * event.changeX / slotWidth;
      const last = routeCount - 1;
      const limit = 12 / slotWidth;
      const edge = delta < 0 ? 0 : last;
      const outward = delta < 0 ? current + delta < edge : current + delta > edge;
      // Resist only the distance outside the usable range; reversing back into
      // the bar responds immediately even after the picker reached its edge.
      const remaining = delta < 0 ? Math.min(0, edge - current) : Math.max(0, edge - current);
      const next = outward ? current + remaining + (delta - remaining) * 0.3 : current + delta;
      position.set(Math.max(-limit, Math.min(last + limit, next)));
    })
    // eslint-disable-next-line react-hooks/refs -- Gesture release calls the JS handler outside render.
    .onEnd((_, success) => { if (success) runOnJS(selectIndex)(Math.max(0, Math.min(routeCount - 1, Math.round(position.get())))); })
    .onFinalize((_, success) => {
      if (!success) {
        const current = committed.get();
        position.set(reducedMotion ? current : withTiming(current, settle));
      }
      pressed.set(reducedMotion ? 0 : withTiming(0, settle));
    }), [committed, folded, position, pressed, reducedMotion, routeCount, selectIndex, slotWidth]);

  const selectorStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: direction * position.get() * slotWidth },
      { scaleX: 1.08 + pressed.get() * 0.08 },
      { scaleY: 1.20 + pressed.get() * 0.08 },
    ],
  }));

  if (keyboardOpen || (route.name === "messages" && chat) || !routeCount) return null;
  const items = folded ? [routes[activeIndex]] : routes;
  const expandLabel = { uz: "Menyuni ochish", ru: "Развернуть меню", en: "Expand navigation" }[language];

  return (
    <View pointerEvents="box-none" style={[styles.location, { bottom: insets.bottom + 8, left: insets.left, right: insets.right }]}>
      <View pointerEvents="box-none" style={{ width: expandedWidth }}>
        <GestureDetector gesture={pan}>
          <View collapsable={false} accessibilityRole={folded ? undefined : "tablist"}
            style={[styles.bar, { width: folded ? barHeight : expandedWidth }]}>
            <Glass theme={theme} />
            {!folded && <Animated.View pointerEvents="none" style={[styles.selector, { width: slotWidth }, selectorStyle]}>
              <Glass theme={theme} raised />
            </Animated.View>}
            {items.map(item => {
              const selected = item.key === routes[activeIndex].key;
              const meta = destinations[item.name];
              const label = copyText(translate(language, meta.label));
              const color = String(selected ? theme.primary : theme.textMuted);
              return (
                <Pressable key={item.key} accessibilityRole={folded ? "button" : "tab"}
                  accessibilityLabel={folded ? expandLabel : label}
                  accessibilityState={folded ? { expanded: false } : { selected }}
                  onPress={folded ? () => foldedTabs.setState({ [route.key]: false }) : () => select(item.key)}
                  onLongPress={folded ? undefined : () => navigation.emit({ type: "tabLongPress", target: item.key })}
                  style={styles.cell}>
                  <View style={[styles.glyph, selected && styles.selectedGlyph]}>
                    <Ionicons name={meta.icon} size={23} color={color} />
                    {item.name === "messages" && unread > 0 && (
                      <View style={[styles.badge, { backgroundColor: theme.primary }]}>
                        <AppText style={[styles.badgeText, { color: theme.onPrimary }]}>{unread > 99 ? "99+" : unread}</AppText>
                      </View>
                    )}
                    {!folded && <AppText numberOfLines={1} color={color} style={styles.label}>{label}</AppText>}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </GestureDetector>
      </View>
    </View>
  );
}

function Glass({ theme, raised = false }: { theme: ThemeTokens; raised?: boolean }) {
  const dark = theme.mode === "dark";
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[
      StyleSheet.absoluteFill, styles.glass,
      { backgroundColor: raised ? (dark ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.24)") : theme.tabBar,
        borderColor: raised ? (dark ? "rgba(255,255,255,0.33)" : "rgba(255,255,255,0.85)") : theme.glassBorder },
    ]}>
      <LinearGradient colors={[String(theme.glassHighlight), "transparent", dark ? "rgba(0,0,0,0.22)" : "rgba(20,40,32,0.11)"]}
        locations={[0, 0.50, 1]} start={{ x: 0.22, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  location: { position: "absolute", alignItems: "center" },
  bar: { height: barHeight, paddingHorizontal: innerInset, flexDirection: "row", alignItems: "center", alignSelf: "flex-start" },
  selector: { position: "absolute", start: innerInset, top: 4, height: 60 },
  glass: { borderWidth: 1, borderRadius: 36, overflow: "hidden" },
  cell: { flex: 1, alignItems: "center", justifyContent: "center", height: barHeight, minWidth: 0 },
  glyph: { alignItems: "center", gap: 3, maxWidth: "100%", paddingHorizontal: 2 },
  selectedGlyph: { transform: [{ scale: 1.08 }] },
  label: { fontSize: 10, lineHeight: 13, fontWeight: "700", textAlign: "center" },
  badge: { position: "absolute", top: -2, left: "55%", minWidth: 14, paddingHorizontal: 3, borderRadius: 8, alignItems: "center" },
  badgeText: { fontSize: 8, lineHeight: 13, fontWeight: "800" },
});
