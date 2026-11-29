import { BlurTargetView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "expo-router";
import {
  Animated,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ScrollViewProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { memo, useEffect, useRef, useState, type PropsWithChildren, type ReactNode, type RefObject } from "react";
import Reanimated, {
  FadeInDown,
  ReduceMotion,
  useReducedMotion,
} from "react-native-reanimated";

import { GlassBlurTargetContext } from "@/components/glass-blur-target";
import { useNavigationBarScroll, useTabScrollReset } from "@/components/navigation-blur-target";
import { AndroidSoftGlow } from "@/components/android-soft-glow";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useDesktopTabWheel } from "@/hooks/use-desktop-tab-wheel";
import { useTabSwipe } from "@/hooks/use-tab-swipe";

const AmbientOrbs = memo(function AmbientOrbs() {
  const theme = useAppTheme();
  const { isDesktop } = useResponsiveLayout();

  if (theme.wallpaperUrl) return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={{uri:theme.wallpaperUrl}} resizeMode="cover" style={StyleSheet.absoluteFill}/>
    <View style={[StyleSheet.absoluteFill,{backgroundColor:theme.mode === "dark" ? "rgba(0,0,0,0.52)" : "rgba(255,255,255,0.62)"}]}/>
  </View>;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[
          String(theme.backgroundStart),
          String(theme.backgroundMiddle),
          String(theme.backgroundEnd),
        ]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      {Platform.OS === "android" ? (
        <>
          <View style={[styles.orb, styles.orbTop, isDesktop && styles.orbTopDesktop]}>
            <AndroidSoftGlow color={theme.orbOne} diameter={isDesktop ? 440 : 270} blurRadius={46} />
          </View>
          <View style={[styles.orb, styles.orbBottom, isDesktop && styles.orbBottomDesktop, styles.androidOrbBottom]}>
            <AndroidSoftGlow color={theme.orbTwo} diameter={isDesktop ? 520 : 320} blurRadius={46} />
          </View>
          <View style={[styles.orb, styles.orbMiddle, isDesktop && styles.orbMiddleDesktop, styles.androidOrbMiddle]}>
            <AndroidSoftGlow color={theme.glassHighlight} diameter={isDesktop ? 320 : 190} blurRadius={46} />
          </View>
        </>
      ) : <DriftingOrbs isDesktop={isDesktop} />}
      <LinearGradient
        colors={[
          theme.mode === "dark" ? "rgba(0,122,87,0.07)" : "rgba(255,255,255,0.5)",
          theme.mode === "dark" ? "rgba(0,122,87,0.02)" : "rgba(255,255,255,0.02)",
          theme.mode === "dark" ? "rgba(0,122,87,0)" : "rgba(0,122,87,0.08)",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.sheen}
      />
    </View>
  );
});

function DriftingOrbs({ isDesktop }: { isDesktop: boolean }) {
  const theme = useAppTheme();
  const [drift] = useState(() => new Animated.Value(0));
  const reduceMotion = useReducedMotion();
  const isFocused = useIsFocused();

  useEffect(() => {
    if (reduceMotion || !isFocused) {
      drift.stopAnimation();
      drift.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 9800,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 9800,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [drift, isFocused, reduceMotion]);
  return (
    <>
      <Animated.View
        style={[
          styles.orb,
          styles.orbTop,
          isDesktop && styles.orbTopDesktop,
          {
            backgroundColor: theme.orbOne,
            transform: [
              {
                translateY: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 26],
                }),
              },
              {
                translateX: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -18],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          styles.orbBottom,
          isDesktop && styles.orbBottomDesktop,
          {
            backgroundColor: theme.orbTwo,
            transform: [
              {
                translateY: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, -20],
                }),
              },
              {
                translateX: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-10, 18],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          styles.orbMiddle,
          isDesktop && styles.orbMiddleDesktop,
          {
            backgroundColor: theme.glassHighlight,
            transform: [
              {
                translateY: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-16, 18],
                }),
              },
              {
                translateX: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, -14],
                }),
              },
            ],
          },
        ]}
      />
    </>
  );
}

type AppFrameProps = PropsWithChildren<{
  scroll?: boolean;
  fixedHeader?: ReactNode;
  /** Let fixed-header Android screens scroll decorative content behind the hidden status area. */
  scrollBehindStatusBar?: boolean;
  contentStyle?: ViewStyle;
  scrollProps?: ScrollViewProps;
  scrollRef?: RefObject<ScrollView | null>;
  renderScrollContent?: (contentContainerStyle: StyleProp<ViewStyle>) => ReactNode;
  wide?: boolean;
  noPadding?: boolean;
  desktopNavigationInset?: boolean;
  onOpenProfile?: () => void;
  onSwipeRefresh?: () => void;
  swipesDisabled?: boolean;
  animateEntrance?: boolean;
}>;

export function AppFrame({
  children,
  fixedHeader,
  scrollBehindStatusBar = false,
  scroll = true,
  contentStyle,
  scrollProps,
  scrollRef,
  renderScrollContent,
  wide,
  noPadding,
  desktopNavigationInset,
  onOpenProfile,
  onSwipeRefresh,
  swipesDisabled,
  animateEntrance = true,
}: AppFrameProps) {
  const swipeHandlers = useTabSwipe({ disabled: swipesDisabled, onOpenProfile, onRefresh: onSwipeRefresh });
  const wheelRootRef = useDesktopTabWheel({ disabled: swipesDisabled });
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const fullHeightScroll = Platform.OS === "android" && scrollBehindStatusBar && Boolean(fixedHeader);
  const scrollTopInset = fullHeightScroll ? insets.top : 0;
  const { isDesktop, isTablet } = useResponsiveLayout();
  const reportNavigationScroll = useNavigationBarScroll();
  const ownScrollRef = useRef<ScrollView | null>(null);
  const scrollTarget = scrollRef ?? ownScrollRef;
  useTabScrollReset(() => {
    const target = scrollTarget.current;
    if (!target || (Platform.OS !== "web" && !target.getNativeScrollRef())) return false;
    target.scrollTo({ x: 0, y: 0, animated: false });
    reportNavigationScroll?.(0);
    return true;
  }, scroll && !renderScrollContent);
  const blurTarget = useRef<View | null>(null);
  const [fixedHeaderHeight, setFixedHeaderHeight] = useState(0);
  const content = [
    styles.content,
    {
      maxWidth: wide
        ? isDesktop
          ? 1180
          : isTablet
            ? 920
            : 720
        : isTablet
          ? 760
          : 720,
      paddingHorizontal: noPadding ? 0 : isDesktop ? 32 : isTablet ? 24 : 20,
      paddingTop: isDesktop ? 22 : 12,
      paddingBottom:
        desktopNavigationInset && isDesktop
          ? 48
          : Platform.OS === "web"
            ? 120
            : 132,
    },
    contentStyle,
  ];
  // Only controls float over the scroll viewport. Empty space lets content and gestures through.
  const header = fixedHeader ? (
    <View pointerEvents={Platform.OS === "web" ? "none" : "box-none"} testID="app-fixed-header-layer" style={[
      styles.fixedHeaderLayer,
      fullHeightScroll && { top: scrollTopInset },
      desktopNavigationInset && isDesktop && { left: 130 },
    ]}>
      <View pointerEvents={Platform.OS === "web" ? "none" : "box-none"} onLayout={event => setFixedHeaderHeight(event.nativeEvent.layout.height)}
        style={[content, { paddingBottom: 0 }]}>
        {fixedHeader}
      </View>
    </View>
  ) : null;
  const topFade = null;
  // Keep the first content at the same resting position, but let decorative
  // pixels scroll through the display-cutout area beneath the fixed safe header.
  const scrollContent = fixedHeader ? [content, { paddingTop: fixedHeaderHeight + scrollTopInset }] : content;
  // Virtualized screens own the scroll container while sharing the same insets,
  // background and swipe handlers. Never nest their list inside a ScrollView.
  const body = renderScrollContent ? renderScrollContent(scrollContent) : scroll ? (
    <ScrollView
      {...scrollProps}
      onScroll={reportNavigationScroll ? event => {
        reportNavigationScroll(event.nativeEvent.contentOffset.y);
        scrollProps?.onScroll?.(event);
      } : scrollProps?.onScroll}
      scrollEventThrottle={reportNavigationScroll ? scrollProps?.scrollEventThrottle ?? 48 : scrollProps?.scrollEventThrottle}
      ref={scrollTarget}
      role="main"
      style={styles.scroll}
      contentContainerStyle={scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View role="main" style={scrollContent}>
      {children}
    </View>
  );

  return (
    <View
      ref={wheelRootRef}
      {...swipeHandlers}
      style={[styles.frame, { backgroundColor: theme.background },
        Platform.OS === "web" && !scroll ? ({ overflow: "clip" } as unknown as ViewStyle) : null]}
    >
      {/* Backdrop paints to the display edge independently of control-safe padding. */}
      <BlurTargetView ref={blurTarget} pointerEvents="none" style={StyleSheet.absoluteFill}>
        <AmbientOrbs />
      </BlurTargetView>
      <SafeAreaView style={styles.safe} edges={fullHeightScroll ? ["left", "right"] : ["top", "left", "right"]}>
      <GlassBlurTargetContext.Provider value={blurTarget}>
        {Platform.OS === "web" || !animateEntrance ? (
          <View
            style={[
              styles.animatedContent,
              desktopNavigationInset &&
                isDesktop &&
                styles.animatedContentDesktopNavigation,
            ]}
          >
            {body}
            {Platform.OS !== "web" ? topFade : null}
            {header}
          </View>
        ) : (
          <Reanimated.View
            entering={undefined}
            style={[
              styles.animatedContent,
              desktopNavigationInset &&
                isDesktop &&
                styles.animatedContentDesktopNavigation,
            ]}
          >
            {body}
            {topFade}
            {header}
          </Reanimated.View>
        )}
      </GlassBlurTargetContext.Provider>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    overflow: "hidden",
  },
  safe: { flex: 1 },
  scroll: {
    flex: 1,
  },
  fixedHeaderLayer: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 20 },
  animatedContent: {
    flex: 1,
  },
  animatedContentDesktopNavigation: {
    paddingLeft: 130,
  },
  content: {
    width: "100%",
    alignSelf: "center",
    paddingTop: 12,
    paddingBottom: Platform.OS === "web" ? 120 : 132,
  },
  androidOrbBottom: { transform: [{ translateY: 12 }, { translateX: -10 }] },
  androidOrbMiddle: { transform: [{ translateY: -16 }, { translateX: 18 }] },
  orb: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.2,
    ...(Platform.OS === "web"
      ? ({ filter: "blur(46px)" } as unknown as ViewStyle)
      : {}),
  },
  orbTop: {
    width: 270,
    height: 270,
    top: -110,
    right: -90,
  },
  orbBottom: {
    width: 320,
    height: 320,
    left: -150,
    bottom: 20,
    opacity: 0.14,
  },
  orbBottomDesktop: {
    width: 520,
    height: 520,
    left: -190,
    bottom: -80,
  },
  orbMiddle: {
    width: 190,
    height: 190,
    top: "36%",
    right: -118,
    opacity: 0.1,
  },
  orbMiddleDesktop: {
    width: 320,
    height: 320,
    right: -80,
  },
  orbTopDesktop: {
    width: 440,
    height: 440,
    top: -190,
    right: -70,
  },
  sheen: {
    position: "absolute",
    width: "150%",
    height: 180,
    top: 60,
    left: "-25%",
    transform: [{ rotate: "-9deg" }],
    opacity: 0.18,
  },
});
