import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useAppStore } from "@/store/app-store";
import type { ChatItem } from "@/lib/chat-api";

export function MessageReactions({ item }: { item: ChatItem }) {
  const theme = useAppTheme();
  const accountId = useAppStore(s => s.user.id);
  if (!item.reactions.length) return null;
  const counts = new Map<string, number>();
  let selected = "";
  for (const { emoji, userId } of item.reactions) {
    counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
    if (userId === accountId) selected = emoji;
  }
  return (
    <View pointerEvents="none" style={styles.row} testID="message-reactions">
      {Array.from(counts, ([emoji, count]) => (
        <View key={emoji} style={[styles.chip, {
          backgroundColor: selected === emoji ? theme.primary : theme.primarySoft,
        }]}>
          <Text style={styles.emoji}>{emoji}</Text>
          <Text style={[styles.count, { color: selected === emoji ? theme.background : theme.text }]}>
            {count}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 4, flexShrink: 1, maxWidth: "100%" },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 14, paddingHorizontal: 7, paddingVertical: 2 },
  emoji: { fontSize: 15, lineHeight: 20 },
  count: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
});
