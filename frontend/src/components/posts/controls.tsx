import { useReducedMotion } from "react-native-reanimated";
import { BlurView } from "expo-blur";
import React, { useEffect, useState, useRef, type ComponentProps, type ReactNode } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useAppStore } from "@/store/app-store";
import { useTranslation } from "@/hooks/use-translation";
import { Avatar } from "@/components/avatar";
import { GlassSurface } from "@/components/glass-surface";
import { languageCopy } from "./copy";
import type { Person } from "./api";
export type Icon = ComponentProps<typeof Ionicons>["name"];
export function useViewer() {
  return useAppStore((s) => s.user.id) || "guest";
}
export function useUI() {
  const h = useAppTheme();
  const { language } = useTranslation();
  return { h, t: languageCopy(language), dark: h.mode === "dark" };
}
export const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  spread: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  pill: {
    borderRadius: 26,
    minHeight: 43,
    paddingHorizontal: 17,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    width: "100%",
    maxWidth: 580,
    overflow: "hidden",
    borderWidth: 0,
  },
  field: {
    minHeight: 48,
    fontSize: 16,
    borderRadius: 17,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  body: { fontSize: 17, lineHeight: 24 },
  label: { fontWeight: "700", fontSize: 15 },
  small: { fontSize: 12, lineHeight: 17 },
  card: { borderRadius: 26, borderWidth: 1, padding: 16, paddingBottom: 8, gap: 12 },
  link: { borderRadius: 14, borderWidth: 1, paddingVertical: 9, paddingHorizontal: 12 },
  gap: { gap: 12 },
  wrap: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
});
const s = styles;
export function Round({
  name,
  label,
  click,
  active = false,
  disabled = false,
  plain = false,
  size = 22,
}: {
  name: Icon;
  label: string;
  click: () => void;
  active?: boolean;
  disabled?: boolean;
  plain?: boolean;
  size?: number;
}) {
  const { h } = useUI();
  const icon = <Ionicons name={name} color={String(active ? h.onPrimary : h.text)} size={size} />;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={click}
      disabled={disabled}
      style={({ pressed }) => [
        s.round,
        { opacity: disabled ? 0.4 : pressed ? 0.72 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] },
      ]}
    >
      {active ? (
        <LinearGradient colors={[String(h.primary), String(h.primaryDark)]} style={s.round}>
          {icon}
        </LinearGradient>
      ) : plain ? (
        icon
      ) : (
        <GlassSurface style={s.round} variant="strong">
          {icon}
        </GlassSurface>
      )}
    </Pressable>
  );
}
export function ActionButton({
  title,
  icon,
  click,
  disabled = false,
  primary = false,
  danger = false,
}: {
  title: string;
  icon?: Icon;
  click: () => void;
  disabled?: boolean;
  primary?: boolean;
  danger?: boolean;
}) {
  const { h } = useUI(),
    color = primary ? h.onPrimary : danger ? h.danger : h.text;
  return (
    <Pressable
      onPress={click}
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      style={({ pressed }) => [
        s.pill,
        {
          backgroundColor: primary ? (danger ? h.danger : h.primary) : h.surfaceMuted,
          opacity: disabled ? 0.48 : pressed ? 0.72 : 1,
        },
      ]}
    >
      {icon && <Ionicons name={icon} color={String(color)} size={19} />}
      <Text style={[s.label, { color }]}>{title}</Text>
    </Pressable>
  );
}
export function Field({
  inputRef,
  ...props
}: ComponentProps<typeof TextInput> & { inputRef?: React.Ref<TextInput> }) {
  const { h } = useUI();
  return (
    <TextInput
      ref={inputRef}
      {...props}
      placeholderTextColor={h.textMuted}
      accessibilityLabel={props.accessibilityLabel ?? props.placeholder}
      style={[
        s.field,
        { backgroundColor: h.surfaceMuted, borderColor: h.border, color: h.text },
        props.style,
      ]}
    />
  );
}
export function Face({ person, size = 40 }: { person: Person; size?: number }) {
  const demo: Record<string, [Icon, string, string]> = {
    earth: ["earth", "#129d83", "#075b64"],
    space: ["planet", "#8065e3", "#252d76"],
    lc: ["flash", "#0abb85", "#005f4c"],
    tech: ["hardware-chip", "#4386f9", "#283c8d"],
  };
  const d = demo[person.id];
  if (!d) return <Avatar name={person.name} avatarUrl={person.avatar} size={size} />;
  return (
    <LinearGradient
      style={[s.round, { width: size, height: size, borderRadius: size / 2 }]}
      colors={[d[1], d[2]]}
    >
      {person.id === "lc" ? (
        <Image
          source={require("../../../assets/brand/logo-mark-web.webp")}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Ionicons name={d[0]} size={size * 0.61} color="white" />
      )}
    </LinearGradient>
  );
}
export function Sheet({
  title,
  close,
  children,
  busy = false,
  footer,
  tall = false,
}: {
  title: string;
  close: () => void;
  busy?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
}) {
  const { t, h, dark } = useUI(),
    { width, height } = useWindowDimensions(),
    safe = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [y] = useState(() => new Animated.Value(reduced ? 0 : 900));
  const [opacity] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const closing = useRef(false),
    driver = Platform.OS !== "web";
  useEffect(() => {
    const motion = Animated.parallel([
      reduced
        ? Animated.timing(y, { toValue: 0, duration: 0, useNativeDriver: driver })
        : Animated.spring(y, {
            toValue: 0,
            damping: 22,
            stiffness: 190,
            mass: 0.9,
            useNativeDriver: driver,
          }),
      Animated.timing(opacity, { toValue: 1, duration: reduced ? 0 : 210, useNativeDriver: driver }),
    ]);
    motion.start();
    return () => motion.stop();
  }, [y, opacity, reduced, driver]);
  const dismiss = () => {
    if (closing.current || busy) return;
    Keyboard.dismiss();
    closing.current = true;
    Animated.parallel([
      Animated.timing(y, { toValue: height, duration: reduced ? 0 : 210, useNativeDriver: driver }),
      Animated.timing(opacity, { toValue: 0, duration: reduced ? 0 : 190, useNativeDriver: driver }),
    ]).start(({ finished }) => {
      if (finished) close();
      else closing.current = false;
    });
  };
  return (
    <Modal
      visible
      transparent
      animationType="none"
      hardwareAccelerated
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, alignItems: "center", justifyContent: width >= 740 ? "center" : "flex-end" }}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity, backgroundColor: "rgba(0,12,8,.32)" }]}
        >
          {Platform.OS !== "android" && (
            <BlurView
              pointerEvents="none"
              intensity={34}
              tint={dark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          )}
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={dismiss} />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            s.sheet,
            {
              backgroundColor: dark ? "#182320" : h.surfaceRaised,
              borderColor: h.border,
              maxHeight: Math.max(180, height - safe.top - 24),
              flexShrink: 1,
              paddingBottom: Math.max(18, safe.bottom + 8),
              transform: [{ translateY: y }],
            },
            width >= 740 && { borderRadius: 30 },
            tall && { height: Math.min(700, height * 0.78) },
          ]}
        >
          {width < 740 && (
            <View
              style={{
                height: 4,
                width: 37,
                borderRadius: 2,
                alignSelf: "center",
                marginTop: 9,
                backgroundColor: h.border,
              }}
            />
          )}
          <View
            style={[s.spread, { paddingLeft: 20, paddingRight: 9, paddingTop: 6, paddingBottom: 8 }]}
          >
            <Text numberOfLines={1} style={{ color: h.text, fontWeight: "800", fontSize: 20, flex: 1 }}>
              {title}
            </Text>
            <Round label={t("close")} name="close" click={dismiss} plain disabled={busy} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={{ flexGrow: tall ? 1 : 0, flexShrink: 1 }}
            contentContainerStyle={{ gap: 11, paddingHorizontal: 17, paddingBottom: 10 }}
          >
            {children}
          </ScrollView>
          {footer && <View style={{ paddingHorizontal: 16, paddingTop: 7 }}>{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
