import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useAppStore } from "@/store/app-store";
export function OfficialBadge() {
  const theme = useAppTheme();
  const language = useAppStore((s) => s.language);
  return (
    <View
      accessible
      testID="official-chat-badge"
      accessibilityLabel={
        language === "uz"
          ? "Rasmiy Logic Coin"
          : language === "en"
            ? "Official Logic Coin"
            : "Официальный Logic Coin"
      }
      style={{
        backgroundColor: theme.primary,
        width: 16,
        height: 16,
        borderRadius: 8,
        flexShrink: 0,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "center",
      }}
    >
      <Ionicons name="checkmark" size={11} color={String(theme.onPrimary)} />
    </View>
  );
}
