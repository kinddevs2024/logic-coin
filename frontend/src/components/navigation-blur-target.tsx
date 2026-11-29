import { BlurTargetView } from "expo-blur";
import { useNavigation } from "expo-router";
import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, type View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { GlassBlurTargetContext, ScreenBlurTargetContext } from "@/components/glass-blur-target";
import { useAppTheme } from "@/hooks/use-app-theme";

export const NavigationBarScrollContext = createContext<((offset: number) => void) | null>(null);

export function useNavigationBarScroll() {
  return useContext(NavigationBarScrollContext);
}

export function useAndroidNavigationReducedMotion(enabled: boolean) {
  const [reduced, setReduced] = useState(useReducedMotion());
  useEffect(() => {
    if (!enabled) return;
    let received = false;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {
      received = true;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (!received) setReduced(value);
    }, () => {});
    return () => { received = true; subscription.remove(); };
  }, [enabled]);
  return reduced;
}

// Each screen's modal uses its own stable target. A focus change doesn't need
// to update context for the other, still-mounted screens.
type SceneProps = PropsWithChildren<{ fadeOnFocus?: boolean; reducedMotion?: boolean }>;

export function NavigationBlurScene(props: SceneProps) {
  if (Platform.OS !== "android") return props.children;
  return <AndroidNavigationScene {...props} />;
}

function AndroidNavigationScene({ children, fadeOnFocus, reducedMotion }: SceneProps) {
  const target = useRef<View | null>(null);
  const navigation = useNavigation();
  const initialReducedMotion = useReducedMotion();
  const reduceMotion = reducedMotion ?? initialReducedMotion;
  const [progress] = useState(() => new Animated.Value(1));
  const [motion] = useState(() => ({
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  }));

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    let animation: Animated.CompositeAnimation | undefined;
    let shownForFocus = false;
    const show = () => {
      if (shownForFocus) return;
      shownForFocus = true;
      animation?.stop();
      progress.setValue(0);
      animation = Animated.timing(progress, {
        toValue: 1,
        duration: fadeOnFocus ? 145 : 190,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      });
      animation.start();
    };
    const unsubscribeFocus = navigation.addListener("focus", show);
    const unsubscribeBlur = navigation.addListener("blur", () => {
      shownForFocus = false;
      animation?.stop();
      progress.setValue(1);
    });
    if (navigation.isFocused()) show();
    return () => {
      unsubscribeFocus();
      unsubscribeBlur();
      animation?.stop();
      progress.setValue(1);
    };
  }, [fadeOnFocus, navigation, progress, reduceMotion]);

  return (
    <ScreenBlurTargetContext.Provider value={target}>
      <GlassBlurTargetContext.Provider value={target}>
        <Animated.View style={[styles.scene, !fadeOnFocus && motion]}>
          <BlurTargetView ref={target} style={styles.scene}>{children}</BlurTargetView>
          {fadeOnFocus && !reduceMotion && <NavigationEntryFade progress={progress} />}
        </Animated.View>
      </GlassBlurTargetContext.Provider>
    </ScreenBlurTargetContext.Provider>
  );
}

function NavigationEntryFade({ progress }: { progress: Animated.Value }) {
  const { background } = useAppTheme();
  const [opacity] = useState(() => progress.interpolate({
    inputRange: [0, 1], outputRange: [0.22, 0], extrapolate: "clamp",
  }));
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { backgroundColor: background, opacity }]} />
  );
}

const styles = StyleSheet.create({ scene: { flex: 1 } });
