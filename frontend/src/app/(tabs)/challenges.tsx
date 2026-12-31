import { ProfileButton } from "@/components/account-controls";
import {Pet,useStep,stepTo} from '@/components/petpal';
import {useIsFocused} from 'expo-router';
import {useEffect,useRef} from 'react';
import type {ScrollView} from 'react-native';
import { isTelegramMiniApp } from "@/lib/telegram-context";
import { useUiCopy } from "@/components/localized-native";

import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";
import { ChallengeAppRequired } from "@/components/challenge-app-required";
import Animated, { FadeIn } from "react-native-reanimated";

import { AppFrame } from "@/components/app-frame";
import { AppText } from "@/components/app-text";
import { ChallengeCard } from "@/components/challenge-card";
import { ChallengeProgress } from "@/components/challenge-progress";
import { GiftInventoryModal } from "@/components/gift-inventory-modal";
import { GlassSurface } from "@/components/glass-surface";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useChallenges } from "@/hooks/use-challenges";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useTranslation } from "@/hooks/use-translation";

const copy = {
  ru: { title: "Челленджи", daily: "Сегодня", complete: "пройдено", earned: "Заработано", empty: "Готовим игры дня", refresh: "Обновить", pool: "Призовой фонд" },
  en: { title: "Challenges", daily: "Today", complete: "complete", earned: "Earned", empty: "Preparing today’s games", refresh: "Refresh", pool: "Prize pool" },
  uz: { title: "Sinovlar", daily: "Bugun", complete: "bajarildi", earned: "Yig‘ildi", empty: "Bugungi o‘yinlar tayyorlanmoqda", refresh: "Yangilash", pool: "Mukofot jamg‘armasi" },
} as const;

export default function ChallengesScreen() {
  if (Platform.OS === "web" && !isTelegramMiniApp()) return <AppFrame><ChallengeAppRequired /></AppFrame>;
  return <AvailableChallengesScreen />;
}

function AvailableChallengesScreen() {
  const { copyText, copyContent } = useUiCopy();
  const theme = useAppTheme();
  const { language } = useTranslation();
  const router = useRouter();
  const [giftsOpen, setGiftsOpen] = useState(false);
  const { isTablet, isDesktop } = useResponsiveLayout();
  const { today, isLoading, refresh, pendingGameKey } = useChallenges();
  const c = copy[language];
  const wide = isTablet || isDesktop;
  const stage=useStep(), focused=useIsFocused();
  const list=useRef<View>(null),gameRef=useRef<View>(null),scroll=useRef<ScrollView>(null);
  const first=today?.games.find(g=>g.state.status!=='completed');
  const goHome=()=>{stepTo(6);router.replace('/' as never)};
  useEffect(()=>{
    if(!focused)return;
    if(stage===40){const t=setTimeout(()=>stepTo(4),550);return()=>clearTimeout(t)}
    if(stage===3||stage===4){
     const t=setTimeout(()=>{
      const ref=stage===3?list:gameRef;
      ref.current?.measureInWindow((_x,y)=>{if(y>180)scroll.current?.scrollTo({y:y-113,animated:false})});
     },110);return()=>clearTimeout(t)
    }
  },[focused,stage,first?.key]);
  function play(){
   if(!first)return goHome();
   stepTo(40,first.key);
   router.push({pathname:'/play/[gameKey]',params:{gameKey:first.key,mode:'challenge'}} as never);
  }

  return (
    <AppFrame scrollRef={scroll} wide desktopNavigationInset contentStyle={styles.page} swipesDisabled={giftsOpen}>
      <View style={styles.header}>
        <ProfileButton />
        <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.headerTitle}>{copyContent(c.title)}</AppText>
          <View style={styles.headerActions}>
          <Pressable hitSlop={4} accessibilityRole="button" accessibilityLabel={copyText(language === "ru" ? "История челленджей" : language === "uz" ? "Sinovlar tarixi" : "Challenge history")} onPress={() => router.push("/challenge-history" as never)}><GlassSurface variant="strong" style={styles.headerIcon}><Ionicons name="time-outline" size={18} color={String(theme.text)} /></GlassSurface></Pressable>
          <Pressable hitSlop={4} accessibilityRole="button" accessibilityLabel={copyText(language === "ru" ? "Мои подарки" : language === "uz" ? "Sovg‘alarim" : "My gifts")} onPress={() => setGiftsOpen(true)}><GlassSurface variant="strong" style={styles.headerIcon}><Ionicons name="gift-outline" size={18} color={String(theme.text)} /></GlassSurface></Pressable>
          </View>
      </View>

      <Animated.View entering={Platform.OS === "android" ? undefined : FadeIn.duration(350)}>
        <ChallengeProgress today={today} />
      </Animated.View>


      {isLoading ? (
        <View style={styles.loading}><ActivityIndicator color={String(theme.primary)} /><AppText muted>{copyContent(c.empty)}</AppText></View>
      ) : (
        <View ref={list} collapsable={false} style={[styles.grid, wide && styles.gridWide]}>
          {(today?.games ?? []).map((game, index) => (
            <View ref={game.key===first?.key?gameRef:undefined} collapsable={false} key={game.key} style={[styles.cell, wide && styles.cellWide]}>
              <ChallengeCard
                game={game}
                state={game.state}
                index={index}
                loading={pendingGameKey === game.key}
                onPress={() => router.push({ pathname: "/play/[gameKey]", params: { gameKey: game.key, mode: "challenge" } } as never)}
              />
            </View>
          ))}
        </View>
      )}

      {!isLoading && !today?.games.length ? (
        <View style={styles.emptyBlock}>
          <Pressable onPress={() => void refresh()} style={[styles.refresh, { backgroundColor: theme.primary }]}>
            <Ionicons name="refresh" size={18} color={String(theme.onPrimary)} />
            <AppText color={String(theme.onPrimary)} variant="label">{copyContent(c.refresh)}</AppText>
          </Pressable>
        </View>
      ) : null}
      {focused&&!isLoading&&stage===3?<Pet key="games" step={3} empty={!first} target={list} next={()=>first?stepTo(4):goHome()}/>:null}
      {focused&&stage===4?<Pet key="first" step={4} empty={!first} target={gameRef} next={play}/>:null}
      <GiftInventoryModal visible={giftsOpen} viewOnly onClose={() => setGiftsOpen(false)} />
    </AppFrame>
  );
}

const styles = StyleSheet.create({
  page: { maxWidth: 1180 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 22 },
  headerTitle: { flex: 1, minWidth: 0 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  hero: { borderRadius: 30, padding: 18, gap: 15, overflow: "hidden" },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 16 },
  eyebrow: { fontSize: 10, lineHeight: 13, fontWeight: "900", letterSpacing: 1.4 },
  heroTitle: { marginTop: 2, fontSize: 24, lineHeight: 30, fontWeight: "900" },
  scoreOrb: { minWidth: 92, minHeight: 76, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  scoreNumber: { fontSize: 20, lineHeight: 25, fontWeight: "900" },
  scoreLabel: { fontSize: 9, lineHeight: 12, fontWeight: "800", textTransform: "uppercase" },
  progressTrack: { height: 8, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  prizeRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  grid: { gap: 11, marginTop: 16 },
  gridWide: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "100%" },
  cellWide: { width: "49%", flexGrow: 1, minWidth: 330 },
  loading: { minHeight: 260, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyBlock: { marginTop: 16, gap: 12 },
  refresh: { alignSelf: "center", marginTop: 18, minHeight: 50, borderRadius: 18, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 8 },
});
