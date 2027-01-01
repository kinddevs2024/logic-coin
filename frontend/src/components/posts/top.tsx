import { ProfileButton } from "@/components/account-controls";
import { useDismissSearch } from "@/components/chat/use-dismiss-search";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, Text, TextInput, View, StyleSheet } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Face, Round, styles as s, useUI, type Icon } from "./controls";
import { FollowButton } from "./cards";
import type { Author, Scope } from "./api";

export function ProfileHeading({
  author,
  own,
  follow,
  busy,
  compact,
}: {
  author: Author;
  own: boolean;
  follow: () => void;
  busy: boolean;
  compact?: boolean;
}) {
  const { h, t } = useUI();
  return (
    <View style={{ paddingHorizontal: compact ? 4 : 18, paddingVertical: 16, gap: 16 }}>
      {!compact && (
        <View style={s.row}>
          <Face person={author} size={62} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontSize: 20, fontWeight: "800", color: h.text }} numberOfLines={2}>
              {author.name}
            </Text>
            {author.username && (
              <Text style={{ fontSize: 14, color: h.textMuted }}>@{author.username}</Text>
            )}
          </View>
        </View>
      )}
      <View style={s.spread}>
        {(
          [
            ["title", author.total],
            ["followers", author.followers],
            ["following", author.following],
          ] as const
        ).map(([label, count]) => (
          <View key={label} style={{ alignItems: "center", gap: 2, flex: 1 }}>
            <Text style={{ fontWeight: "700", fontSize: 19, color: h.text }}>{count}</Text>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={{ fontSize: 13, color: h.textMuted }}
            >
              {t(label)}
            </Text>
          </View>
        ))}
      </View>
      {!own && <FollowButton author={author} click={follow} busy={busy} />}
    </View>
  );
}

type HeaderProps = {
  scope: Scope;
  pick: (k: Scope) => void;
  term: string;
  change: (s: string) => void;
  search: boolean;
  start: () => void;
  dismiss: () => void;
  create: () => void;
};
const tabs = ["for-you", "following", "saved"] as const;
export function FeedHeader({
  scope,
  pick,
  term,
  change,
  search,
  start,
  dismiss,
  create,
}: HeaderProps) {
  const { t, h } = useUI();
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(390);
  const [motion] = useState(() => new Animated.Value(search ? 1 : 0));
  const [position] = useState(
    () =>
      new Animated.Value(
        Math.max(
          0,
          tabs.findIndex((a) => a === scope),
        ),
      ),
  );
  useDismissSearch(search, dismiss, "post-list-search");
  const small = width < 370;
  const hit = small ? 37 : 43;
  const w = width - 20;
  const tw = w / 3;
  useEffect(() => {
    const anim = Animated.timing(motion, {
      toValue: search ? 1 : 0,
      duration: reduce ? 0 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [search, reduce, motion]);
  useEffect(() => {
    const anim = Animated.timing(position, {
      toValue: Math.max(
        0,
        tabs.findIndex((a) => a === scope),
      ),
      duration: reduce ? 0 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [scope, reduce, position]);
  const icon = (label: string, name: Icon, click: () => void, plus = false) => (
    <Pressable
      onPress={click}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        height: 44,
        width: hit,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={
          plus
            ? {
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: h.primary,
                alignItems: "center",
                justifyContent: "center",
              }
            : undefined
        }
      >
        <Ionicons name={name} color={String(plus ? h.onPrimary : h.text)} size={plus ? 26 : 22} />
      </View>
    </Pressable>
  );
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ paddingTop: 9, paddingBottom: 4, paddingHorizontal: 10, gap: 15 }}
    >
      <View
        pointerEvents={search ? "none" : "auto"}
        accessibilityElementsHidden={search}
        style={[s.row, { gap: 0, opacity: search ? 0 : 1 }]}
      >
        <ProfileButton />
        <View style={{ flex: 1 }} />
        {icon(t("search"), "search-outline", start)}
        {icon(t("create"), "add", create, true)}
      </View>
      <View style={[s.row, { gap: 0 }]}>
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 3,
            left: 0,
            height: 38,
            borderRadius: 15,
            backgroundColor: h.primarySoft,
            width: tw,
            transform: [
              {
                translateX: position.interpolate({
                  inputRange: [0, 1, 2],
                  outputRange: [0, tw, tw * 2],
                }),
              },
            ],
          }}
        />
        {tabs.map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={t(key)}
            accessibilityState={{ selected: key === scope }}
            onPress={() => pick(key)}
            style={{
              alignItems: "center",
              justifyContent: "center",
              width: tw,
              height: 44,
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                fontSize: width < 400 ? 13 : 15,
                letterSpacing: -0.3,
                color: scope === key ? h.primary : h.textMuted,
                fontWeight: "700",
              }}
            >
              {t(key)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Animated.View
        nativeID="post-list-search"
        pointerEvents={search ? "auto" : "none"}
        style={{
          position: "absolute",
          top: 9,
          right: 10,
          height: 44,
          borderRadius: 16,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: h.surfaceRaised,
          opacity: motion,
          width: motion.interpolate({ inputRange: [0, 1], outputRange: [36, Math.max(36, w)] }),
        }}
      >
        {search && (
          <>
            <TextInput
              autoFocus
              accessibilityLabel={t("find")}
              placeholder={t("find")}
              value={term}
              maxLength={80}
              returnKeyType="search"
              autoCapitalize="none"
              onChangeText={change}
              onKeyPress={(e) => {
                if (e.nativeEvent.key === "Escape") dismiss();
              }}
              placeholderTextColor={h.textMuted}
              style={{
                paddingLeft: 14,
                flex: 1,
                minWidth: 0,
                height: 44,
                color: h.text,
                fontSize: 15,
              }}
            />
            {term ? icon(t("clear"), "close-circle-outline", () => change("")) : null}
            {icon(t("close"), "close", dismiss)}
          </>
        )}
      </Animated.View>
    </View>
  );
}
export function BackHeader({
  title,
  back,
  create,
}: {
  title: string;
  back: () => void;
  create?: () => void;
}) {
  const { h, t } = useUI();
  return (
    <View style={[s.row, { height: 62, paddingHorizontal: 8, gap: 6 }]}>
      <Round label={t("close")} name="arrow-back" plain click={back} />
      <Text
        style={{ color: h.text, fontSize: 23, fontWeight: "800", flex: 1, letterSpacing: -0.65 }}
      >
        {title}
      </Text>
      {create && <Round name="add" active size={26} label={t("create")} click={create} />}
    </View>
  );
}
export function Divider() {
  const { h } = useUI();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: h.border }} />;
}
