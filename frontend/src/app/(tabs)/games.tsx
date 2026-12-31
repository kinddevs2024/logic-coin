import { ProfileButton } from "@/components/account-controls";
import { playerLevel } from "@/games/player-level";
import { useUiCopy } from "@/components/localized-native";

import { isGameVisible } from "@/constants/game-availability";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Fragment, memo, useCallback, useMemo, useState } from "react";
import { FlatList, Image, Platform, Pressable, StyleSheet, View, type ListRenderItemInfo, type StyleProp, type ViewStyle } from "react-native";

import { AppFrame } from "@/components/app-frame";
import { useNavigationBarScroll } from "@/components/navigation-blur-target";
import { AppText } from "@/components/app-text";
import { GameEconomyModal } from "@/components/game-economy";
import { BottleThemes } from "@/games/bottle-flip/themes";
import { GlassSurface } from "@/components/glass-surface";

import { gameCoverFor } from "@/constants/game-covers";
import { GAME_BY_KEY, GAME_CATALOG, localizeGame, type LocalizedGame } from "@/constants/games";
import { EMPTY_GAME_PROGRESS, type GameId, useGameProgressStore } from "@/games/progress-store";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useClientReady } from "@/hooks/use-client-ready";
import { useGameProgressSync } from "@/hooks/use-game-progress-sync";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useTranslation } from "@/hooks/use-translation";
import { gamesApi } from "@/lib/api";
import { androidImageProps } from "@/lib/android-image";
import { useAppStore } from "@/store/app-store";
import type { GameCatalogItem } from "@/types";

const copy = {
  ru: { title: "Игры", best: "Монеты", play: "Играть" },
  en: { title: "Games", best: "Coins", play: "Play" },
  uz: { title: "O‘yinlar", best: "Tangalar", play: "O‘ynash" },
} as const;

const CATALOG_KEY_BY_SERVER_KEY: Readonly<Record<string, string>> = {
  "color-focus": "tsvet",
  "color-stroop": "tsvet",
  "reflex-hit": "udar",
  strike: "udar",
  "find-number": "space-find-number",
  "geo-master": "geography-quiz",
  fact: "fact",
  facts: "fact",
  "shadow-match": "shadow",
};

const PROGRESS_KEY_BY_SERVER_KEY: Partial<Record<string, GameId>> = {
  "color-focus": "tsvet",
  "color-stroop": "tsvet",
  "reflex-hit": "udar",
  strike: "udar",
  "find-number": "space-find-number",
  "geo-master": "geography-quiz",
  fact: "pulse",
  facts: "pulse",
  "shadow-match": "shadow",
};

function mapServerGame(entry: GameCatalogItem): LocalizedGame | null {
  const catalog = GAME_BY_KEY[CATALOG_KEY_BY_SERVER_KEY[entry.key] ?? entry.key];
  if (!catalog) return null;
  return {
    ...catalog,
    id: entry.id,
    key: entry.key,
    slug: entry.slug,
    challengeEnabled: entry.challengeEnabled,
    practiceEnabled: entry.practiceEnabled,
  };
}

function LevelBadge() {
  const theme = useAppTheme();
  const { language } = useTranslation();
  const level = useGameProgressStore((state) => playerLevel(state.games));
  const label = { ru: "Уровень", en: "Level", uz: "Daraja" }[language];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label + " " + level} testID="player-level"
      style={{ width: 44, height: 44, justifyContent: "center", alignItems: "center" }}>
      <Ionicons name="shield" size={43} color={String(theme.primary)} />
      <AppText style={{ position: "absolute", top: 9, fontSize: 16, lineHeight: 22, color: theme.onPrimary, fontWeight: "900" }}>{level}</AppText>
    </View>
  );
}

function GamesHeader() {
  const { copyContent } = useUiCopy();
  const router = useRouter();
  const { language } = useTranslation();

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 22 }}>
        <ProfileButton />
        <AppText variant="title" numberOfLines={1} style={{ flex: 1 }}>{copyContent(copy[language].title)}</AppText>
        <LevelBadge />
      </View>{process.env.EXPO_PUBLIC_LOCAL_GAMES_PREVIEW === '1' && <Pressable accessibilityRole="button" onPress={() => router.push('/preview-games' as never)} style={{ padding: 18, backgroundColor: '#007A57', borderRadius: 18, marginBottom: 14 }}><AppText style={{ color: '#fff', textAlign: 'center', fontWeight: '800' }}>{copyContent(language === 'ru' ? 'Виселица — тест' : language === 'uz' ? 'So‘zni top — sinov' : 'Hangman — preview')}</AppText></Pressable>}</View>
  );
}

const GameCard = memo(function GameCard({ game, ready, wide, onOpenSkins }: {
  game: GameCatalogItem;
  ready: boolean;
  wide: boolean;
  onOpenSkins: (gameId: GameId) => void;
}) {
  const { copyContent, formatCopy } = useUiCopy();
  const theme = useAppTheme();
  const router = useRouter();
  const { language } = useTranslation();
  const c = copy[language];
  const progressKey = PROGRESS_KEY_BY_SERVER_KEY[game.key] ?? (game.key as GameId);
  const coins = useGameProgressStore((state) => ready ? state.games[progressKey]?.coins ?? EMPTY_GAME_PROGRESS.coins : EMPTY_GAME_PROGRESS.coins);
  const cover = gameCoverFor(game.key);
  const accent = String(theme.primary);
  const playForeground = String(theme.onPrimary);
  const play = () => router.push(game.key === "bottle-flip" ? "/practice/bottle-flip" as never : { pathname: "/play/[gameKey]", params: { gameKey: game.key, mode: "practice" } } as never);

  return (
    <View collapsable={false} style={[styles.cell, wide && styles.cellWide]}>
      <GlassSurface intensity={68} variant="strong" style={styles.card}>
        <Pressable accessibilityRole="button" accessibilityLabel={formatCopy("{0}: {1}", [c.play, game.title])} onPress={play} style={({ pressed }) => [styles.playArea, pressed && styles.pressed]}>
          <View style={[styles.icon, { backgroundColor: `${accent}18`, borderColor: `${accent}38` }]}>
            {cover ? <Image source={cover} resizeMode="cover" {...androidImageProps} style={styles.cover} accessibilityIgnoresInvertColors /> : <Ionicons name={game.icon as React.ComponentProps<typeof Ionicons>["name"]} color={accent} size={28} />}
          </View>
          <View style={styles.copy}>
            <AppText style={[styles.title, { color: theme.text }]} numberOfLines={2}>{copyContent(game.title)}</AppText>
            <View style={styles.bestRow}>
              <Ionicons name="diamond-outline" size={13} color={accent} />
              <AppText style={[styles.best, { color: accent }]}>{copyContent(c.best)} {copyContent(coins)}</AppText>
            </View>
          </View>
        </Pressable>
        <View style={styles.cardActions}>
          {game.key !== "light-sequence" ? <Pressable accessibilityRole="button" accessibilityLabel={formatCopy("Скины: {0}", [game.title])} onPress={() => onOpenSkins(progressKey)} style={({ pressed }) => [styles.skinButton, { borderColor: `${accent}42`, backgroundColor: `${accent}13` }, pressed && styles.pressed]}>
            <Ionicons name="shirt-outline" color={accent} size={17} />
          </Pressable> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={formatCopy("{0}: {1}", [c.play, game.title])} onPress={play} style={({ pressed }) => [styles.playButton, { backgroundColor: theme.primary }, pressed && styles.pressed]}>
            <Ionicons name="play" color={playForeground} size={15} />
            <AppText style={[styles.playText, { color: playForeground }]}>{copyContent(c.play)}</AppText>
          </Pressable>
        </View>
      </GlassSurface>
    </View>
  );
});

function CatalogRowSeparator() {
  return <View style={styles.rowSeparator} />;
}

function CatalogProgressSync() {
  useGameProgressSync();
  return null;
}

const catalogRowKey = (row: GameCatalogItem[]) => row[0].key;

export default function GamesScreen() {
  const { language } = useTranslation();
  const reportNavigationScroll = useNavigationBarScroll();
  const { isTablet, isDesktop } = useResponsiveLayout();
  const accessToken = useAppStore((state) => state.accessToken);
  const authMode = useAppStore((state) => state.authMode);
  const ready = useClientReady();
  const [economyGameId, setEconomyGameId] = useState<GameId | null>(null);
  const wide = isTablet || isDesktop;
  const query = useQuery({
    queryKey: ["games", accessToken],
    queryFn: () => gamesApi.list(accessToken!),
    enabled: authMode === "authenticated" && Boolean(accessToken),
    staleTime: 60_000,
  });
  const authenticated = authMode === "authenticated" && Boolean(accessToken);
  const games = useMemo(() => {
    const catalog = authenticated && query.isSuccess
      ? query.data
          .filter((entry) => entry.practiceEnabled)
          .map(mapServerGame)
          .filter((entry): entry is LocalizedGame => entry !== null)
      : GAME_CATALOG;
    const complete = catalog.some((entry) => entry.key === "bottle-flip") ? catalog : [...catalog, GAME_BY_KEY["bottle-flip"]!];
    return complete.filter((entry) => entry.key !== "fact" && isGameVisible(entry.key)).map((entry) => localizeGame(entry, language));
  }, [authenticated, language, query.data, query.isSuccess]);
  const rows = useMemo(() => {
    const result: GameCatalogItem[][] = [];
    const columns = wide ? 2 : 1;
    for (let index = 0; index < games.length; index += columns) {
      result.push(games.slice(index, index + columns));
    }
    return result;
  }, [games, wide]);
  const renderRow = useCallback(({ item }: ListRenderItemInfo<GameCatalogItem[]>) => (
    <View><View style={wide ? styles.listRowWide : undefined}>
      {item.map((game) => <GameCard key={game.key} game={game} ready={ready} wide={wide} onOpenSkins={setEconomyGameId} />)}
    </View></View>
  ), [ready, wide]);
  const renderNativeCatalog = (contentContainerStyle: StyleProp<ViewStyle>) => (
    <>
      <FlatList
        role="main"
        onScroll={reportNavigationScroll ? event => reportNavigationScroll(event.nativeEvent.contentOffset.y) : undefined}
        scrollEventThrottle={reportNavigationScroll ? 48 : undefined}
        style={styles.list}
        contentContainerStyle={contentContainerStyle}
        data={rows}
        keyExtractor={catalogRowKey}
        renderItem={renderRow}
        ListHeaderComponent={GamesHeader}
        ItemSeparatorComponent={CatalogRowSeparator}
        initialNumToRender={4}
        maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={50}
        windowSize={3}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
      {economyGameId === "bottle-flip" ? <BottleThemes visible onClose={() => setEconomyGameId(null)} /> : economyGameId ? <GameEconomyModal gameId={economyGameId} visible onClose={() => setEconomyGameId(null)} /> : null}
    </>
  );

  return (
    <>
      <CatalogProgressSync />
      <AppFrame wide desktopNavigationInset contentStyle={styles.page} scrollProps={{ removeClippedSubviews: false }} renderScrollContent={Platform.OS === "android" ? renderNativeCatalog : undefined}>
        {Platform.OS !== "android" ? (
          <>
            <GamesHeader />
            <View style={[styles.grid, wide && styles.gridWide]}>
              {games.map((game) => <Fragment key={game.key}><GameCard game={game} ready={ready} wide={wide} onOpenSkins={setEconomyGameId}/></Fragment>)}
            </View>
            {economyGameId === "bottle-flip" ? <BottleThemes visible onClose={() => setEconomyGameId(null)} /> : economyGameId ? <GameEconomyModal gameId={economyGameId} visible onClose={() => setEconomyGameId(null)} /> : null}
          </>
        ) : null}
      </AppFrame>
    </>
  );
}

const styles = StyleSheet.create({
  page: { maxWidth: 1180 },
  grid: { gap: 11 },
  gridWide: { flexDirection: "row", flexWrap: "wrap" },
  list: { flex: 1 },
  listRowWide: { flexDirection: "row", flexWrap: "wrap", gap: 11 },
  rowSeparator: { height: 11 },
  cell: { width: "100%" },
  cellWide: { width: "49%", minWidth: 330, flexGrow: 1 },
  playArea: { flex: 1, minWidth: 0, alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 13, borderRadius: 22 },
  pressed: { opacity: 0.87, transform: [{ scale: 0.99 }] },
  card: { minHeight: 74, borderRadius: 999, padding: 8, flexDirection: "row", alignItems: "center", gap: 8, overflow: "hidden", ...(Platform.OS === "android" ? { elevation: 2, shadowOpacity: 0 } : {}) },
  icon: { width: 54, height: 54, borderRadius: 27, borderWidth: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  cover: { width: "100%", height: "100%", borderRadius: 27 },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: "900" },
  bestRow: { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 4 },
  best: { fontSize: 10, lineHeight: 13, fontWeight: "900" },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  skinButton: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  playButton: { minWidth: 82, minHeight: 42, borderRadius: 21, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  playText: { color: "#FFFFFF", fontSize: 11, lineHeight: 14, fontWeight: "900" },
});
