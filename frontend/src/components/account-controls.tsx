import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable } from "react-native";
import { ProfileDrawer } from "@/components/profile-drawer";
import { Avatar } from "@/components/avatar";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useAppStore } from "@/store/app-store";

export function ProfileButton({ onOpen }: { onOpen?: () => void }) {
  const user = useAppStore((state) => state.user);
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        pointerEvents="auto"
        accessibilityRole="button"
        accessibilityLabel={t("tabs.profile")}
        onPress={onOpen ?? (() => setOpen(true))}
      >
        <Avatar userId={user.id} name={user.name} avatarUrl={user.avatarUrl} size={44} />
      </Pressable>
      {open && (
        <ProfileDrawer
          visible
          onClose={() => setOpen(false)}
          onSettings={() => router.push("/settings")}
          onInvite={() => router.push("/invite")}
        />
      )}
    </>
  );
}

export function SettingsButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("profile.settings")}
      onPress={() => router.push("/settings")}
      style={({ pressed }) => ({
        width: 40, height: 44, alignItems: "center", justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name="settings-outline" size={23} color={String(theme.primary)} />
    </Pressable>
  );
}
