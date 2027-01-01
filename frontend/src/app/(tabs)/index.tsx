import {focusRef} from '@/components/petpal';
import { LinearGradient } from "expo-linear-gradient";
import { ProfileButton } from "@/components/account-controls";
import {Pet, useStep, stepTo, tour, restore, owner} from '@/components/petpal';
import { helpCenterContent } from "@/lib/help-center-content";
import { payoutReceiptCopy } from "@/lib/payout-receipt-copy";
import { HomeActivityBlocks } from "@/components/home-activity-blocks";
import { RaffleBanner } from "@/components/raffle-banner";
import { useUiCopy } from "@/components/localized-native";

import { HomeTutorial } from "@/components/home-tutorial";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RankingPreview } from "@/components/ranking-preview";
import Svg, { Circle } from "react-native-svg";
import { Pressable, StyleSheet, View, ScrollView, Platform, type ViewStyle } from "react-native";

import { AppFrame } from "@/components/app-frame";
import { HomeDesktopAds } from "@/components/home-desktop-ads";
import { AppButton } from "@/components/buttons";
import { FloatingHomeGift } from "@/components/floating-home-gift";
import { AppText } from "@/components/app-text";
import { ChallengeCard } from "@/components/challenge-card";
import { ChallengeEmptyState } from "@/components/challenge-empty-state";
import { GlassSurface } from "@/components/glass-surface";
import { LeaderboardModal } from "@/components/leaderboard-modal";
import { NotificationInbox } from "@/components/notification-inbox";
import { ProfileDrawer } from "@/components/profile-drawer";
import { SavingsScene } from "@/components/savings-scene";
import { HomeChallengeClock } from "@/components/home-challenge-clock";
import { MonthlyActivityInfo } from "@/components/monthly-activity-info";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useChallenges } from "@/hooks/use-challenges";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useTranslation } from "@/hooks/use-translation";
import { useAppStore } from "@/store/app-store";
import { inboxApi } from "@/lib/api";
import { INBOX_PREFETCH_MS, REWARD_OFFER_MS, useStartup } from "@/lib/active-startup";

function ProgressDonut({ value, progress, color, accessibilityLabel }: { value: string; progress: number; color: string; accessibilityLabel: string }) {
  const { copyText, copyContent } = useUiCopy();
  const size = 56;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0) * circumference;
  return (
    <View accessible accessibilityLabel={copyText(accessibilityLabel)} style={styles.donut}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={`${color}30`} strokeWidth={strokeWidth} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" strokeDasharray={`${dash} ${circumference - dash}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <AppText style={[styles.donutValue, { color }]}>{copyContent(value)}</AppText>
    </View>
  );
}

const homeFadeDepth = 28;

export default function HomeScreen() {
  const { copyText, copyContent } = useUiCopy();
  const theme = useAppTheme();
  const { t, language } = useTranslation();
  const router = useRouter();
  const { isDesktop } = useResponsiveLayout();
  const isWeb = Platform.OS === "web";
  const sideBySide = isWeb && isDesktop;
  const mobileWeb = isWeb && !isDesktop;
  const jarTarget = focusRef("pet-jar");
  const challengesTarget = useRef<View>(null);
  const rankingTarget = focusRef("pet-open");
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const petStep=useStep();
  const lastTourStep=useRef(0);
  useEffect(()=>{
    const previous=lastTourStep.current;
    lastTourStep.current=petStep;
    if(Platform.OS==="web" || ![1,6,8,0].includes(petStep))return;
    if(!petStep){
      if(previous===6)scrollRef.current?.scrollTo({y:0,animated:false});
      return;
    }
    const scroll=(month:boolean)=>{
      if(petStep!==6){scrollRef.current?.scrollTo({y:0,animated:false});return}
      if(month){scrollRef.current?.scrollToEnd({animated:false});return}
      const scroll=scrollRef.current;
      const item=focusRef('pet-week').current;
      const content=(scroll as (ScrollView & {getInnerViewRef?:()=>View|null})|null)?.getInnerViewRef?.();
      if(scroll && item && content)item.measureLayout(content,(_x,y)=>scroll.scrollTo({y:Math.max(0,y-105),animated:false}),()=>{});
    };
    const timings:Record<string,number[][]>=require("@/components/timing.json");
    const timers=[100,480,1050].map(ms=>setTimeout(()=>scroll(false),ms));
    if(petStep===6)timers.push(setTimeout(()=>scroll(true),Math.round((timings[language+'-6']?.at(-1)?.[0]??12000)*.48)));
    return()=>timers.forEach(clearTimeout);
  },[petStep,language]);
  const [tourActive, setTourActive] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [activityInfoOpen, setActivityInfoOpen] = useState<"week" | "month" | null>(null);
  const [giftBounds, setGiftBounds] = useState<{ top: number; bottom: number; width: number }>();
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const inboxToken = useAppStore(state => state.accessToken);
  const canPrefetch = useStartup(s => Platform.OS !== "android" || s.stage >= INBOX_PREFETCH_MS);
  const giftReady = useStartup(s => Platform.OS !== "android" || s.stage >= REWARD_OFFER_MS);
  useEffect(() => {
    if (!inboxToken || !canPrefetch) return;
    void queryClient.prefetchInfiniteQuery({
      queryKey: ["inbox", inboxToken, true],
      initialPageParam: null as { date: string; id: string } | null,
      queryFn: ({ pageParam }) => inboxApi.list(inboxToken, true, pageParam),
      staleTime: 60_000,
    });
  }, [inboxToken, canPrefetch, queryClient]);
  const refreshHome = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all(["bootstrap", "challenges", "leaderboard", "home-activity", "unread-count"].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
    } finally { setRefreshing(false); }
  };
  const balance = useAppStore((state) => state.balanceUnits);
  const goal = useAppStore((state) => state.goalUnits);
  const user = useAppStore((state) => state.user);
  const { today, pendingGameKey } = useChallenges();

  const bank = (
    <View ref={jarTarget} collapsable={false} pointerEvents="auto" testID="home-pinned-bank" onLayout={({ nativeEvent: { layout } }) => {
      setGiftBounds({ top: layout.height * 0.08, bottom: layout.height * 0.82, width: layout.width });
    }} style={[styles.hero, sideBySide && styles.heroDesktop]}>
      <SavingsScene balance={balance} goal={goal} compact={!sideBySide} clipArtwork={mobileWeb}>
        {!tourActive && <View style={styles.actions}>
          <AppButton
            variant="secondary"
            icon="flash"
            onPress={() => router.push("/challenges" as never)}
            style={styles.action}
          >
            {copyContent(t("home.earn"))}
          </AppButton>
          <AppButton icon="wallet" onPress={() => router.push("/withdraw")} glow style={styles.action}>
            {copyContent(t("home.withdraw"))}
          </AppButton>
        </View>}
      </SavingsScene>
      <View collapsable={false} pointerEvents={Platform.OS === "web" ? "none" : "box-none"} style={StyleSheet.absoluteFill}>
        {giftReady && <FloatingHomeGift key="bank-attached-gift" active={!tourActive && !drawerOpen && !leaderboardOpen && !inboxOpen && !activityInfoOpen} bounds={giftBounds} />}
      </View>
    </View>
  );

  const trackScroll = ({ nativeEvent }: import("react-native").NativeSyntheticEvent<import("react-native").NativeScrollEvent>) => {
    scrollY.current = nativeEvent.contentOffset.y;
  };

  const header = (
      <View pointerEvents={Platform.OS === "web" ? "none" : "box-none"} testID="home-fixed-header" style={styles.header}>
        <View pointerEvents={Platform.OS === "web" ? "none" : "box-none"} style={styles.headerSide}>
          <ProfileButton onOpen={() => setDrawerOpen(true)} />
        </View>
        <View pointerEvents="auto" testID="pet-open" ref={rankingTarget} collapsable={false}><RankingPreview metric="yesterday" onPress={() => setLeaderboardOpen(true)} /></View>
        <View pointerEvents={Platform.OS === "web" ? "none" : "box-none"} style={[styles.headerSide, styles.headerSideEnd]}>
          <View pointerEvents="auto" style={styles.headerLinks}>
            {([
              { path: "/help-center", label: helpCenterContent[language].title, icon: "help-circle-outline" },
              { path: "/receipts", label: payoutReceiptCopy[language].title, icon: "receipt-outline" },
            ] as const).map(item => (
              <Pressable key={item.path} accessibilityRole="button" accessibilityLabel={item.label}
                onPress={() => router.push(item.path as never)}
                style={({ pressed }) => [styles.headerLink, { opacity: pressed ? 0.75 : 1 }]}>
                {item.path === "/help-center" ? (
                  <LinearGradient testID="home-help" colors={["#5946de", "#9650f5", "#eb9cff"]}
                    start={{ x: 0, y: 0.8 }} end={{ x: 1, y: 0 }}
                    style={[styles.headerLinkSurface, { overflow: "hidden", borderWidth: 1, borderColor: "#ffffff99" }]}>
                    <Ionicons name="help" color="white" size={29} />
                    <Ionicons name="sparkles" color="white" size={11} style={{ position: "absolute", top: 5, right: 4 }} />
                    <Ionicons name="star" color="#ffe9af" size={7} style={{ position: "absolute", bottom: 8, left: 5 }} />
                    {[[7,12],[12,5],[34,25],[28,36],[9,21]].map(([x,y]) =>
                      <View key={x} style={{ position: "absolute", left:x, top:y, width:2, height:2, borderRadius:1, backgroundColor:"white" }} />)}
                  </LinearGradient>
                ) : <GlassSurface intensity={66} variant="strong" style={styles.headerLinkSurface}>
                  <Ionicons name={item.icon} size={22} color={String(theme.text)} />
                </GlassSurface>}
              </Pressable>
            ))}
          </View>
        </View>
      </View>
  );
  return (<>
    <AppFrame wide desktopNavigationInset clipOuterScroll={isWeb} fixedHeaderInFlow={isWeb}
      fixedHeader={header} contentStyle={styles.content} scrollRef={scrollRef}
      scrollProps={{
        scrollEnabled: !tourActive, scrollEventThrottle: 16, onScroll: trackScroll,
        ...(mobileWeb && { testID: "home-mobile-scroll", style: styles.webScrollFade, contentContainerStyle: styles.mobileScrollContent }),
      }}
      renderScrollContent={sideBySide ? (content, overlays) => (
        <View style={[content, styles.desktopColumns]}>
          {bank}
          <ScrollView ref={scrollRef} role="main" testID="home-desktop-scroll"
            style={[styles.desktopScroll, styles.webScrollFade]} contentContainerStyle={styles.desktopScrollContent}
            showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
            scrollEnabled={!tourActive} scrollEventThrottle={16} onScroll={trackScroll}>
            {refreshing ? <AppText accessibilityLiveRegion="polite" muted>{copyText("Обновляем…")}</AppText> : null}
            {!tourActive ? <HomeDesktopAds position="top" /> : null}
            <RaffleBanner />
            <HomeActivityBlocks touring={tourActive} today={today} pendingGameKey={pendingGameKey} challengesTarget={challengesTarget} />
            {!tourActive ? <HomeDesktopAds position="bottom" /> : null}
          </ScrollView>
          {overlays}
        </View>
      ) : undefined} onOpenProfile={() => setDrawerOpen(true)} onSwipeRefresh={() => void refreshHome()} swipesDisabled={tourActive || drawerOpen || leaderboardOpen || inboxOpen}>


      {sideBySide ? null : <>
      {!isWeb ? <View pointerEvents="none" style={styles.mobileScrollContent} /> : null}
      {bank}
      {refreshing ? <AppText accessibilityLiveRegion="polite" muted>{copyText("Обновляем…")}</AppText> : null}

      {!tourActive ? <HomeDesktopAds position="top" /> : null}
      <View style={styles.dashboard}>

        <RaffleBanner />
        <View style={{ width: "100%", marginTop: Platform.OS === "web" ? 18 : 0 }}><HomeActivityBlocks touring={tourActive} today={today} pendingGameKey={pendingGameKey} challengesTarget={challengesTarget} /></View>
      </View>

      {!tourActive ? <HomeDesktopAds position="bottom" /> : null}

      </>}
      <HomeTutorial onActiveChange={setTourActive} />
      <ProfileDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSettings={() => router.push("/settings")}
        onInvite={() => router.push("/invite")}
        onNotifications={() => setInboxOpen(true)}
      />
      {activityInfoOpen ? <MonthlyActivityInfo period={activityInfoOpen} onClose={() => setActivityInfoOpen(null)} /> : null}
      {leaderboardOpen || (petStep===2||petStep===7) ? <LeaderboardModal visible onClose={() => (petStep===2||petStep===7) ? stepTo(1) : setLeaderboardOpen(false)} /> : null}
      {inboxOpen ? <NotificationInbox onClose={() => setInboxOpen(false)} /> : null}
    </AppFrame>
  </>);
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 12,
  },
  header: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
    zIndex: 20,
  },
  headerSide: { flex: 1, alignItems: "flex-start" },
  headerSideEnd: { alignItems: "flex-end" },
  headerLinks: { flexDirection: "row", gap: 6 },
  headerLink: { width: 44, height: 44, borderRadius: 22 },
  headerLinkSurface: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  actions: {
    flexDirection: "row",
    gap: 10,
    zIndex: 12,
  },
  dashboard: {
    width: "100%",
  },
  desktopColumns: {
    flex: 1,
    minHeight: 0,
    paddingBottom: 0,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 28,
    paddingTop: 6,
  },
  hero: {
    width: "100%",
  },
  rankingPress: { alignSelf: "center", zIndex: 20 },
  rankingPill: { minHeight: 48, borderRadius: 24, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 },
  rankingFaces: { minWidth: 54, flexDirection: "row", alignItems: "center", paddingLeft: 2 },
  rankingFace: { width: 28, height: 28, marginLeft: -10, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" },
  mobileScrollContent: { paddingTop: homeFadeDepth },
  desktopScroll: { flex: 1, minWidth: 0, alignSelf: "stretch", marginTop: -homeFadeDepth },
  webScrollFade: {
    ...({
      overscrollBehaviorY: "contain",
      maskImage: `linear-gradient(to bottom, transparent, black ${homeFadeDepth}px)`,
    } as ViewStyle),
  },
  desktopScrollContent: { paddingTop: homeFadeDepth, paddingBottom: 48 },
  heroDesktop: {
    flex: 1,
    minWidth: 0,

  },
  action: {
    flex: 1,
    minHeight: 64,
  },
  activityStrip: { minHeight: 82, marginTop: 12, borderRadius: 22, paddingHorizontal: 6, paddingVertical: 8, flexDirection: "row", alignItems: "stretch", borderWidth: StyleSheet.hairlineWidth },
  activityItem: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, paddingHorizontal: 4 },
  activityTitle: { minWidth: 0, fontSize: 12, lineHeight: 16, fontWeight: "800", textAlign: "left" },
  activityLabelRow: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center", gap: 4 },
  donut: { width: 56, height: 56, flexShrink: 0, alignItems: "center", justifyContent: "center" },
  donutValue: { position: "absolute", fontSize: 14, lineHeight: 18, fontWeight: "900" },
  activityDivider: { width: StyleSheet.hairlineWidth, alignSelf: "stretch", marginHorizontal: 4 },
  tasksPanel: {
    borderRadius: 34,
    padding: 14,
    marginTop: 10,
    gap: 10,
  },
  tasksPanelDesktop: {
    flex: 1,
    minWidth: 0,
    marginTop: 10,
    padding: 18,
  },
  taskList: {
    gap: 9,
  },
});
