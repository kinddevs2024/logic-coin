import type { ReactNode } from "react";
import type { GestureResponderEvent } from "react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useAppStore } from "@/store/app-store";
import type { RaffleWinnerSystemEvent } from "@/lib/chat-api";

const copy = {
  ru: { title: "Победитель розыгрыша", profile: "Открыть профиль" },
  uz: { title: "Qur’a g‘olibi", profile: "Profilni ochish" },
  en: { title: "Raffle winner", profile: "Open profile" },
};
const locales = { ru: "ru-RU", uz: "uz-UZ", en: "en-US" };
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function RaffleWinnerSystemMessage({ children, onPress, event, createdAt, onProfile, language: previewLanguage }: {
  children?: ReactNode;
  onPress?: (event: GestureResponderEvent) => void;
  event: RaffleWinnerSystemEvent;
  createdAt: string;
  onProfile: (id: string) => void;
  language?: "ru" | "uz" | "en";
}) {
  const theme = useAppTheme();
  const storedLanguage = useAppStore(s => s.language) ?? "uz";
  const language = previewLanguage ?? storedLanguage;
  const c = copy[language];
  const prize = typeof event.amountCents === "number" ? dollars.format(event.amountCents / 100) : event.prizeText;
  const time = new Date(createdAt).toLocaleTimeString(locales[language], { hour: "2-digit", minute: "2-digit", hour12: false });
  return (
    <View style={styles.row} testID="raffle-winner-system-message">
      <Pressable disabled={!onPress} onPress={onPress} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.header}>
          <Ionicons name="trophy-outline" size={15} color={String(theme.warning)} />
          <Text style={[styles.label, { color: theme.textMuted }]}>{c.title}</Text>
          <Text style={[styles.time, { color: theme.textMuted }]}>{time}</Text>
        </View>
        <View style={styles.result}>
          <Pressable accessibilityRole="link" accessibilityLabel={`${c.profile}: ${event.recipientName}`} hitSlop={6}
            onPress={e => { e.stopPropagation(); onProfile(event.recipientId); }} style={styles.recipient}>
            <Text numberOfLines={2} style={[styles.name, { color: theme.text }]}>{event.recipientName}</Text>
          </Pressable>
          {prize ? <Text numberOfLines={2} style={[styles.prize, { color: theme.success }]}>{prize}</Text> : null}
        </View>
        {event.raffleTitle ? <Text numberOfLines={2} style={[styles.raffle, { color: theme.textMuted }]}>{event.raffleTitle}</Text> : null}
        {children}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { width: "100%", alignItems: "center", paddingVertical: 5 },
  card: { width: "100%", maxWidth: 350, borderRadius: 14, borderWidth: 1, padding: 12, gap: 6 },
  header: { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { fontSize: 12, fontWeight: "600", flex: 1, minWidth: 0 },
  time: { fontSize: 11 },
  result: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 5 },
  recipient: { maxWidth: "100%" },
  name: { fontSize: 15, lineHeight: 22, fontWeight: "700", textDecorationLine: "underline" },
  prize: { fontSize: 17, lineHeight: 23, fontWeight: "800", maxWidth: "100%" },
  raffle: { fontSize: 12, lineHeight: 17 },
});
