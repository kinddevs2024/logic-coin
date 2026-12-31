import React, { memo, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import { api, type Entry, type Person } from "./api";
import { age } from "./copy";
import { Face, Round, styles as s, useUI, useViewer, type Icon } from "./controls";
import { splitText, bodyText } from "./rich-text";

export function usePhoto(post?: Entry) {
  const viewer = useViewer();
  return useQuery({
    queryKey: ["social-photo", viewer, post?.id, post?.imageKey],
    queryFn: async () => {
      const response = await api<{ jpeg: string }>("/" + post!.id + "/image");
      return "data:image/jpeg;base64," + response.jpeg;
    },
    enabled: !!post?.imageKey,
    staleTime: post?.audience === "public" ? 300000 : 0,
    gcTime: 60000,
    retry: 1,
  });
}
function Photo({ post }: { post: Entry }) {
  const photo = usePhoto(post),
    { t, h } = useUI(),
    [zoom, setZoom] = useState(false),
    safe = useSafeAreaInsets();
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={photo.isError ? t("retry") : t("image")}
        disabled={!photo.data && !photo.isError}
        onPress={() => (photo.isError ? void photo.refetch() : setZoom(true))}
        style={{
          backgroundColor: h.surfaceMuted,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          aspectRatio: Math.max(0.42, post.aspect || 1.5),
          width: "100%",
        }}
      >
        {photo.data ? (
          <Image resizeMode="contain" style={StyleSheet.absoluteFill} source={{ uri: photo.data }} />
        ) : photo.isError ? (
          <Text style={{ color: h.primary }}>{t("retry")}</Text>
        ) : (
          <ActivityIndicator color={String(h.primary)} />
        )}
      </Pressable>
      {zoom && (
        <Modal
          visible
          transparent
          statusBarTranslucent
          animationType="fade"
          onRequestClose={() => setZoom(false)}
        >
          <Pressable
            testID="fullscreen-photo"
            onPress={() => setZoom(false)}
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            style={{ flex: 1, backgroundColor: "#030605", justifyContent: "center" }}
          >
            <Image resizeMode="contain" style={StyleSheet.absoluteFill} source={{ uri: photo.data }} />
            <View
              style={{
                position: "absolute",
                right: 14,
                top: safe.top + 14,
                padding: 9,
                borderRadius: 25,
                backgroundColor: "#111a",
              }}
            >
              <Ionicons name="close" size={25} color="white" />
            </View>
          </Pressable>
        </Modal>
      )}
    </>
  );
}
export function FollowButton({
  author,
  click,
  busy = false,
  compact = false,
}: {
  author: Person;
  click: () => void;
  busy?: boolean;
  compact?: boolean;
}) {
  const { h, t } = useUI(),
    on = author.subscribed;
  return (
    <Pressable
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={t(on ? "unfollow" : "follow")}
      accessibilityState={{ selected: !!on }}
      style={({ pressed }) => [
        {
          minHeight: compact ? 36 : 42,
          paddingHorizontal: compact ? 6 : 18,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          opacity: busy || pressed ? 0.6 : 1,
          backgroundColor: compact ? "transparent" : on ? h.primarySoft : h.primary,
        },
      ]}
      onPress={click}
    >
      <Text
        numberOfLines={1}
        style={{
          fontSize: compact ? 13 : 15,
          fontWeight: "700",
          color: compact || on ? h.primary : h.onPrimary,
        }}
      >
        {t(on ? "subscribed" : "follow")}
      </Text>
    </Pressable>
  );
}
export type CardAction = "like" | "save" | "comments" | "share" | "options";
function Tap({
  name,
  label,
  active,
  count,
  action,
  disabled,
  click,
}: {
  name: Icon;
  label: string;
  active: boolean;
  count?: number;
  action: CardAction;
  disabled: boolean;
  click: () => void;
}) {
  const { h } = useUI(),
    reduce = useReducedMotion();
  const [bounce] = useState(() => new Animated.Value(0));
  const native = Platform.OS !== "web";
  function press() {
    if (!reduce && (action === "like" || action === "save")) {
      bounce.stopAnimation();
      bounce.setValue(0);
      Animated.sequence([
        Animated.timing(bounce, { toValue: 1, duration: 135, useNativeDriver: native }),
        Animated.spring(bounce, {
          toValue: 0,
          stiffness: 290,
          damping: 13,
          mass: 0.65,
          useNativeDriver: native,
        }),
      ]).start();
    }
    click();
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      accessibilityState={{ selected: active }}
      onPress={press}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          gap: 6,
          alignItems: "center",
          minWidth: 43,
          height: 46,
          opacity: pressed ? 0.54 : 1,
          justifyContent: action === "save" ? "flex-end" : "flex-start",
        },
      ]}
    >
      <Animated.View
        style={{
          transform: [
            {
              translateY: bounce.interpolate({
                inputRange: [0, 1],
                outputRange: [0, action === "save" ? -5 : 0],
              }),
            },
            { scale: bounce.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] }) },
          ],
        }}
      >
        <Ionicons
          name={name}
          size={24}
          color={String(active ? (action === "like" ? "#eb4563" : h.primary) : h.text)}
        />
      </Animated.View>
      {!!count && <Text style={{ color: h.text, fontWeight: "600", fontSize: 14 }}>{count}</Text>}
    </Pressable>
  );
}
export const PostCard = memo(function PostCard({
  post: p,
  act,
  filter,
  locked,
  visit,
  follow,
  busy,
  inProfile,
}: {
  post: Entry;
  act: (post: Entry, action: CardAction) => void;
  filter: (tag: string) => void;
  locked: boolean;
  visit: (id: string) => void;
  follow: (person: Person) => void;
  busy: boolean;
  inProfile?: boolean;
}) {
  const { h, t } = useUI(),
    [open, setOpen] = useState(false);
  const text = bodyText(p);
  const long = text.length > 350 || text.split("\n").length > 6;
  const pieces = splitText(text);
  const tap = (action: CardAction, name: Icon, label: string, active = false, count?: number) => (
    <Tap
      {...{ action, name, label, active, count }}
      disabled={locked && (action === "like" || action === "save")}
      click={() => act(p, action)}
    />
  );
  const audience = p.audience === "followers" ? "fans" : p.audience;
  return (
    <View testID={"post-" + p.id} style={{ paddingTop: 7, paddingBottom: 8 }}>
      {p.sender && (
        <Text style={[s.small, { color: h.textMuted, paddingHorizontal: 16 }]}>
          {t("from")} {p.sender}
        </Text>
      )}
      <View style={[s.row, { paddingLeft: 16, paddingRight: 6, marginBottom: 8, gap: 5 }]}>
        <Pressable
          onPress={() => visit(p.author.id)}
          accessibilityLabel={p.author.name}
          accessibilityRole="button"
          style={[s.row, { minHeight: 44, flex: 1, gap: 9 }]}
        >
          <Face person={p.author} size={36} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "700", color: h.text }}>
              {p.author.name}
            </Text>
            <View style={[s.row, { gap: 4 }]}>
              {p.audience !== "public" && (
                <Ionicons
                  accessibilityLabel={t(audience)}
                  name={p.audience === "recipients" ? "lock-closed" : "people"}
                  color={String(h.textMuted)}
                  size={12}
                />
              )}
              <Text numberOfLines={1} style={{ color: h.textMuted, fontSize: 12, flexShrink: 1 }}>
                {[p.demo ? t("demo") : null, age(p.createdAt, t), p.edited ? t("edited") : null]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
          </View>
        </Pressable>
        {!p.own && !inProfile && !p.author.subscribed && (
          <FollowButton compact author={p.author} busy={busy} click={() => follow(p.author)} />
        )}
        <Round label={t("actions")} name="ellipsis-horizontal" plain click={() => act(p, "options")} />
      </View>
      {p.imageKey && <Photo post={p} />}
      <View style={{ paddingHorizontal: 16, marginTop: p.imageKey ? 10 : 0 }}>
        <Text
          selectable
          numberOfLines={!long || open ? undefined : 6}
          style={[s.body, { color: h.text, letterSpacing: -0.16 }]}
        >
          {pieces.map(({ text, tag, url }, i) =>
            tag || url ? (
              <Text
                key={i}
                accessibilityRole="link"
                style={{ color: h.primary, fontWeight: "600" }}
                onPress={() => (tag ? filter(tag) : void Linking.openURL(url!).catch(() => {}))}
              >
                {text}
              </Text>
            ) : (
              text
            ),
          )}
        </Text>
        {long && !open && (
          <Pressable onPress={() => setOpen(true)}>
            <Text style={{ fontSize: 14, color: h.textMuted }}>{t("more")}</Text>
          </Pressable>
        )}
      </View>
      <View style={[s.row, { gap: 10, paddingHorizontal: 16, paddingTop: 2 }]}>
        {tap(
          "like",
          p.liked ? "heart" : "heart-outline",
          p.liked ? t("unlike") : t("like"),
          p.liked,
          p.likes,
        )}
        {tap("comments", "chatbubble-outline", t("comments"), false, p.comments)}
        {(p.audience !== "recipients" || p.own) && tap("share", "arrow-redo-outline", t("share"))}
        <View style={{ flex: 1 }} />
        {tap(
          "save",
          p.saved ? "bookmark" : "bookmark-outline",
          p.saved ? t("unsave") : t("bookmark"),
          p.saved,
        )}
      </View>
    </View>
  );
});
