import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ActivityIndicator, Image, Pressable, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { api, type List } from "./api";
import { usePhoto } from "./cards";
import { Face, useUI, useViewer } from "./controls";
import { bodyText } from "./rich-text";

export function SharedPost({
  id,
  sender,
  destination,
}: {
  id: string;
  sender: string;
  destination: string;
}) {
  const { h, t } = useUI(),
    router = useRouter(),
    viewer = useViewer(),
    { width } = useWindowDimensions();
  const data = useQuery({
    queryKey: ["chat-post", viewer, id],
    queryFn: () => api<List>("/?id=" + encodeURIComponent(id)),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: "always",
  });
  const post = data.isError ? undefined : data.data?.items[0];
  const photo = usePhoto(post);
  return (
    <View testID="shared-post" style={{ width: Math.min(292, width - 136), maxWidth: "100%", gap: 7 }}>
      <View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
        <Ionicons name="arrow-redo" size={14} color={String(h.primary)} />
        <Text numberOfLines={1} style={{ color: h.textMuted, fontSize: 12, flexShrink: 1 }}>
          {sender}
        </Text>
        <Ionicons name="arrow-forward" size={13} color={String(h.textMuted)} />
        <Text numberOfLines={1} style={{ color: h.textMuted, fontSize: 12, flexShrink: 1 }}>
          {destination}
        </Text>
      </View>
      {post ? (
        <View
          style={{            overflow: "hidden",
            borderRadius: 17,

            backgroundColor: h.surfaceRaised,
            borderColor: h.border,
            borderWidth: 1,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9, padding: 11 }}>
            <Face size={34} person={post.author} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "700", color: h.text }}>
                {post.author.name}
              </Text>
              <Text style={{ fontSize: 12, color: h.textMuted }}>{t("original")}</Text>
            </View>
          </View>
          {post.imageKey && (
            <View
              style={{
                width: "100%",
                aspectRatio: Math.max(0.85, Math.min(2, post.aspect || 1.5)),
                backgroundColor: h.surfaceMuted,
                justifyContent: "center",
              }}
            >
              {photo.data && !photo.isError ? (
                <Image
                  source={{ uri: photo.data }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="cover"
                />
              ) : photo.isLoading ? (
                <ActivityIndicator />
              ) : null}
            </View>
          )}
          <Text numberOfLines={6} style={{ color: h.text, fontSize: 16, lineHeight: 22, padding: 12 }}>
            {bodyText(post)}
          </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("openPost")}
          onPress={(e) => {
            e.stopPropagation();
            router.push({ pathname: "/posts", params: { post: id } } as never);
          }}
          style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 12,
              paddingBottom: 12,
            }}
          >
            <Text style={{ color: h.primary, fontWeight: "700" }}>{t("openPost")}</Text>
            <Ionicons name="arrow-forward" size={17} color={String(h.primary)} />
          </Pressable>
        </View>
      ) : data.isLoading ? (
        <ActivityIndicator />
      ) : (
        <Text style={{ color: h.textMuted }}>{t("unavailable")}</Text>
      )}
    </View>
  );
}
