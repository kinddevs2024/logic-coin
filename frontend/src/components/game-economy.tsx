import { useUiCopy } from "@/components/localized-native";

import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useMemo, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/app-text";
import { cosmeticFor, cosmeticsFor } from "@/games/cosmetics";
import { gameProgressFor, type GameId, useGameProgressStore } from "@/games/progress-store";
import { useClientReady } from "@/hooks/use-client-ready";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { accentForeground, readableAccent } from "@/lib/theme-colors";

const freeSkinLabel = { ru: "Бесплатно", en: "Free", uz: "Bepul" };

export function GameEconomyHud({
  gameId,
  tone = "dark",
  onOpen,
}: {
  gameId: GameId;
  tone?: "dark" | "light";
  onOpen: () => void;
}) {
  const { copyText, copyContent } = useUiCopy();
  const saved = useGameProgressStore((state) => gameProgressFor(state.games, gameId));
  const ready = useClientReady();
  const progress = ready ? saved : gameProgressFor({}, gameId);
  const cosmetic = cosmeticFor(gameId, progress.selectedCosmetic);
  const color = tone === "dark" ? "#272A39" : "#FFFFFF";
  const surface = tone === "dark" ? "rgba(255,255,255,0.76)" : "rgba(16,37,27,0.66)";

  return (
    <View style={styles.hudGroup}>
      <Pressable accessibilityRole="button" accessibilityLabel={copyText("Монеты и скины")} onPress={onOpen} style={({ pressed }) => [styles.coinPill, { backgroundColor: surface }, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="hexagon-multiple" size={18} color="#F5B800" />
        <AppText style={[styles.coinValue, { color }]}>{copyContent(progress.coins)}</AppText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={copyText("Открыть скины")} onPress={onOpen} style={({ pressed }) => [styles.hudIcon, { backgroundColor: surface }, pressed && styles.pressed]}>
        <MaterialCommunityIcons name={cosmetic.icon} size={20} color={tone === "dark" ? cosmetic.primary : "#FFFFFF"} />
      </Pressable>
    </View>
  );
}

export function GameEconomyModal({
  gameId,
  visible,
  onClose,
}: {
  gameId: GameId;
  visible: boolean;
  onClose: () => void;
}) {
  const { copyText, copyContent, formatCopy } = useUiCopy();
  const { language } = useTranslation();
  const theme = useAppTheme();
  const dark = theme.mode === "dark";
  const textStyle = dark ? { color: theme.text } : undefined;
  const mutedStyle = dark ? { color: theme.textMuted } : undefined;
  const panelStyle = dark ? { backgroundColor: theme.surfaceRaised, borderColor: theme.border } : undefined;
  const insetStyle = dark ? { backgroundColor: theme.surfaceMuted } : undefined;
  const insets = useSafeAreaInsets();
  const saved = useGameProgressStore((state) => gameProgressFor(state.games, gameId));
  const ready = useClientReady();
  const progress = ready ? saved : gameProgressFor({}, gameId);
  const purchaseCosmetic = useGameProgressStore((state) => state.purchaseCosmetic);
  const selectCosmetic = useGameProgressStore((state) => state.selectCosmetic);
  const [notice, setNotice] = useState("");
  const [pendingSkinId, setPendingSkinId] = useState<string | null>(null);
  const skins = useMemo(() => cosmeticsFor(gameId), [gameId]);
  const pendingSkin = skins.find((skin) => skin.id === pendingSkinId) ?? null;

  const close = () => {
    setPendingSkinId(null);
    setNotice("");
    onClose();
  };

  const chooseSkin = (id: string, price: number) => {
    const unlocked = progress.unlockedCosmetics.includes(id);
    if (unlocked || price === 0) {
      if (unlocked) selectCosmetic(gameId, id);
      else purchaseCosmetic(gameId, id, 0);
      setNotice("Выбрано");
      setPendingSkinId(null);
      return;
    }
    setPendingSkinId(id);
    setNotice(progress.coins < price ? "Недостаточно coin" : "");
  };

  const confirmPurchase = () => {
    if (!pendingSkin) return;
    const purchased = purchaseCosmetic(gameId, pendingSkin.id, pendingSkin.price);
    setNotice(purchased ? `${pendingSkin.name} куплен и выбран` : "Недостаточно coin");
    if (purchased) setPendingSkinId(null);
  };

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={close}>
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel={copyText("Закрыть")} onPress={close} style={StyleSheet.absoluteFill} />
        <View testID="game-skins-sheet" style={[styles.sheet, dark && { backgroundColor: theme.surface, borderColor: theme.glassBorder, borderWidth: 1 }, { paddingBottom: Math.max(18, insets.bottom + 10) }]}>
          <View style={styles.sheetTop}>
            <View style={styles.walletTitle}>
              <MaterialCommunityIcons name="hexagon-multiple" size={23} color="#F5B800" />
              <AppText style={[styles.sheetTitle, textStyle]}>{copyContent(progress.coins)} {copyText(" coin")}</AppText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={copyText("Закрыть")} onPress={close} style={[styles.closeButton, insetStyle]}>
              <Ionicons name="close" size={22} color={dark ? String(theme.text) : "#282936"} />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.skinRow}>
            {skins.map((skin) => {
              const unlocked = progress.unlockedCosmetics.includes(skin.id);
              const selected = progress.selectedCosmetic === skin.id;
              const accent = readableAccent(skin.primary, theme.mode);
              const name = skin.names?.[language] ?? copyText(skin.name);
              const availability = unlocked ? "" : skin.price === 0 ? `, ${freeSkinLabel[language]}` : `, ${skin.price} coin`;
              return (
                <Pressable key={skin.id} accessibilityRole="button" aria-pressed={selected} accessibilityLabel={formatCopy("{0}{1}", [name, availability])} onPress={() => chooseSkin(skin.id, skin.price)} style={({ pressed }) => [styles.skinCard, panelStyle, selected && { borderColor: accent, borderWidth: 3 }, pressed && styles.pressed]}>
                  <View style={[styles.skinPreview, { backgroundColor: dark ? `${accent}18` : skin.secondary }]}>
                    {skin.preview ? <Image source={skin.preview} resizeMode="contain" style={styles.skinImage} /> : <MaterialCommunityIcons name={skin.icon} size={34} color={accent} />}
                  </View>
                  <AppText numberOfLines={1} style={[styles.skinName, textStyle]}>{name}</AppText>
                  <View style={[styles.skinPrice, insetStyle]}>
                    {unlocked || skin.price === 0 ? <Ionicons name={selected ? "checkmark-circle" : "checkmark"} size={14} color={dark ? String(theme.success) : "#16A34A"} /> : <MaterialCommunityIcons name="hexagon-multiple" size={13} color={dark ? String(theme.warning) : "#E5A900"} />}
                    <AppText style={[styles.skinPriceText, mutedStyle]}>{unlocked ? copyContent(selected ? "Выбран" : "Открыт") : skin.price === 0 ? freeSkinLabel[language] : copyContent(skin.price)}</AppText>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {pendingSkin ? (
            <Animated.View entering={FadeIn.duration(140)} style={[styles.confirmCard, panelStyle]}>
              <View style={[styles.confirmPreview, { backgroundColor: dark ? theme.primarySoft : pendingSkin.secondary }]}>
                <MaterialCommunityIcons name={pendingSkin.icon} size={32} color={readableAccent(pendingSkin.primary, theme.mode)} />
              </View>
              <View style={styles.confirmCopy}>
                <AppText style={[styles.confirmTitle, textStyle]}>{copyText("Купить «")}{copyContent(pendingSkin.name)}»?</AppText>
                <AppText style={[styles.confirmMeta, mutedStyle]}>{copyContent(pendingSkin.price)} {copyText(" coin · останется ")}{copyContent(Math.max(0, progress.coins - pendingSkin.price))}</AppText>
              </View>
              <View style={styles.confirmActions}>
                <Pressable accessibilityRole="button" accessibilityLabel={copyText("Отменить покупку")} onPress={() => setPendingSkinId(null)} style={({ pressed }) => [styles.cancelButton, insetStyle, pressed && styles.pressed]}>
                  <AppText style={[styles.cancelText, textStyle]}>{copyText("Отмена")}</AppText>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={formatCopy("Купить {0} за {1} coin", [copyText(pendingSkin.name), pendingSkin.price])} disabled={progress.coins < pendingSkin.price} onPress={confirmPurchase} style={({ pressed }) => [styles.buyButton, { backgroundColor: pendingSkin.primary }, progress.coins < pendingSkin.price && styles.disabled, pressed && styles.pressed]}>
                  <Ionicons name="bag-check-outline" size={17} color={accentForeground(pendingSkin.primary, theme.mode)} />
                  <AppText style={[styles.buyText, { color: accentForeground(pendingSkin.primary, theme.mode) }]}>{copyText("Купить")}</AppText>
                </Pressable>
              </View>
            </Animated.View>
          ) : null}

          <View style={[styles.cosmeticNote, dark && { backgroundColor: theme.primarySoft }]}>
            <MaterialCommunityIcons name="shield-check-outline" size={20} color={dark ? String(theme.primary) : "#007A57"} />
            <View style={styles.cosmeticNoteCopy}>
              <AppText style={[styles.cosmeticNoteTitle, textStyle]}>{copyText("Игровые coin")}</AppText>
              <AppText style={[styles.cosmeticNoteText, mutedStyle]}>{copyText("Используются только для скинов. Конкурсные coins и деньги хранятся отдельно.")}</AppText>
            </View>
          </View>
          {notice ? <AppText style={[styles.notice, dark && { color: theme.text }]}>{copyContent(notice)}</AppText> : null}
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hudGroup: { flexDirection: "row", alignItems: "center", gap: 7 },
  coinPill: { minHeight: 40, borderRadius: 13, paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: "rgba(255,255,255,0.46)" },
  coinValue: { fontSize: 13, lineHeight: 16, fontWeight: "900" },
  hudIcon: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.46)" },
  backdrop: { flex: 1, backgroundColor: "rgba(16,37,27,0.46)", justifyContent: "flex-end" },
  sheet: { width: "100%", maxWidth: 720, alignSelf: "center", borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: "#F7F7FA", paddingTop: 14, paddingHorizontal: 16, shadowColor: "#000000", shadowOpacity: 0.24, shadowRadius: 24, shadowOffset: { width: 0, height: -8 } },
  sheetTop: { minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  walletTitle: { flexDirection: "row", alignItems: "center", gap: 8 },
  sheetTitle: { color: "#20222E", fontSize: 21, lineHeight: 26, fontWeight: "900" },
  closeButton: { width: 38, height: 38, borderRadius: 14, backgroundColor: "#E1EFE3", alignItems: "center", justifyContent: "center" },
  skinRow: { gap: 10, paddingBottom: 14 },
  skinCard: { width: 116, minHeight: 142, borderRadius: 21, borderWidth: 1, borderColor: "#E0E1E8", backgroundColor: "#FFFFFF", padding: 9, alignItems: "center", gap: 6 },
  skinPreview: { width: 74, height: 66, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  skinImage: { width: 66, height: 66, borderRadius: 12 },
  skinName: { color: "#262833", fontSize: 12, lineHeight: 15, fontWeight: "900", maxWidth: "100%" },
  skinPrice: { minHeight: 21, borderRadius: 999, paddingHorizontal: 8, backgroundColor: "#E1EFE3", flexDirection: "row", alignItems: "center", gap: 4 },
  skinPriceText: { color: "#555866", fontSize: 9, lineHeight: 12, fontWeight: "900" },
  confirmCard: { marginBottom: 12, borderRadius: 20, borderWidth: 1, borderColor: "#D9DBE5", backgroundColor: "#FFFFFF", padding: 11, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 },
  confirmPreview: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  confirmCopy: { flex: 1, minWidth: 160, gap: 2 },
  confirmTitle: { color: "#20222E", fontSize: 14, lineHeight: 18, fontWeight: "900" },
  confirmMeta: { color: "#737685", fontSize: 10, lineHeight: 14, fontWeight: "700" },
  confirmActions: { width: "100%", flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  cancelButton: { minHeight: 40, borderRadius: 13, paddingHorizontal: 15, alignItems: "center", justifyContent: "center", backgroundColor: "#E1EFE3" },
  cancelText: { color: "#454855", fontSize: 12, lineHeight: 16, fontWeight: "900" },
  buyButton: { minHeight: 40, borderRadius: 13, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  buyText: { color: "#FFFFFF", fontSize: 12, lineHeight: 16, fontWeight: "900" },
  cosmeticNote: { minHeight: 64, borderRadius: 18, paddingHorizontal: 13, paddingVertical: 11, backgroundColor: "#D8F2E3", flexDirection: "row", alignItems: "center", gap: 10 },
  cosmeticNoteCopy: { flex: 1, gap: 2 },
  cosmeticNoteTitle: { color: "#153B2B", fontSize: 12, lineHeight: 15, fontWeight: "900" },
  cosmeticNoteText: { color: "#526C5C", fontSize: 10, lineHeight: 14, fontWeight: "700" },
  notice: { color: "#236A42", fontSize: 11, lineHeight: 14, fontWeight: "900", textAlign: "center", marginTop: 4 },
  disabled: { opacity: 0.38 },
  pressed: { transform: [{ scale: 0.97 }] },
});
