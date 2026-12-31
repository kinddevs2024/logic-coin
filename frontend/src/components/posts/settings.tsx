import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppStore } from "@/store/app-store";
import { preview } from "./api";
import { useUI, styles as s, type Icon } from "./controls";
type Shelf = "liked" | "inbox" | "mine";
const settingsItems = ["mine", "liked", ...(preview ? ["inbox" as const] : [])] as const;
const settingIcons: Record<Shelf, Icon> = {
  mine: "person-outline",
  liked: "heart-outline",
  inbox: "mail-unread-outline",
};
export function PostSettings({ afterClose }: { afterClose?: (go: () => void) => void }) {
  const { t, h } = useUI(),
    router = useRouter(),
    token = useAppStore((s) => s.accessToken);
  if (!preview && !token) return null;
  return (
    <View
      style={{
        backgroundColor: h.surface,
        borderRadius: 23,
        paddingHorizontal: 16,
        paddingVertical: 5,
      }}
    >
      <Text style={[s.label, { color: h.text, paddingVertical: 9 }]}>{t("title")}</Text>
      {settingsItems.map((item) => (
        <Pressable
          key={item}
          accessibilityRole="button"
          onPress={() => {
            const go = () =>
              router.push({ pathname: "/posts", params: { section: item } } as never);
            if (afterClose) afterClose(go);
            else go();
          }}
          style={[s.row, { minHeight: 46 }]}
        >
          <Ionicons name={settingIcons[item]} size={21} color={String(h.primary)} />
          <Text style={{ fontSize: 16, color: h.text, flex: 1 }}>{t(item)}</Text>
          <Ionicons name="chevron-forward" size={17} color={String(h.textMuted)} />
        </Pressable>
      ))}
    </View>
  );
}
