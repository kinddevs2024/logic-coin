import { useUiCopy } from "@/components/localized-native";

import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { notifyManager, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "expo-router";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ActivityIndicator, AppState, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { adsApi } from "@/lib/api";
import { offerDelay, OFFER_COOLDOWN_MS, useChallengeAdGate } from "@/lib/challenge-ad-offer";
import { showVerifiedRewardedAd } from "@/lib/rewarded-ad-flow";
import { useAppStore } from "@/store/app-store";
import { REWARD_OFFER_MS, useStartup } from "@/lib/active-startup";
import { useStep } from "./petpal";
import { useRafflePause } from "./raffle-provider";
import type { TodayChallenges } from "@/types";

const COPY = {
  ru: { title: "+45 coin за рекламу", body: "Досмотрите рекламу, чтобы получить coin в рейтинг. Интервал растёт; сброс — в полночь по Ташкенту.", watch: "Смотреть рекламу · +45 coin", skip: "Не сейчас", error: "Награда не получена. Попробуйте позже." },
  en: { title: "+45 coin for an ad", body: "Finish the ad to earn coin for the ranking. The wait increases and resets at Tashkent midnight.", watch: "Watch ad · +45 coin", skip: "Not now", error: "No reward received. Please try again later." },
  uz: { title: "Reklama uchun +45 coin", body: "Reklamani oxirigacha ko‘ring — coin reytingga qo‘shiladi. Kutish uzayadi, Toshkent vaqti bilan yarim tunda yangilanadi.", watch: "Reklama ko‘rish · +45 coin", skip: "Hozir emas", error: "Mukofot olinmadi. Keyinroq urinib ko‘ring." },
};

export function ChallengeAdOffer() {
  const userId = useAppStore(state => state.user.id);
  const ready = useStartup(s => s.account === userId && s.stage >= REWARD_OFFER_MS);
  return Platform.OS === "android" && ready ? <ReadyOffer key={userId} /> : null;
}

function ReadyOffer() {
  const { copyContent } = useUiCopy();
  const token = useAppStore(state => state.accessToken);
  const userId = useAppStore(state => state.user.id);
  const authenticated = useAppStore(state => state.authMode === "authenticated");
  const resultReady = useChallengeAdGate(state => state.resultReady);
  const pathname = usePathname();
  const theme = useAppTheme();
  const { language } = useTranslation();
  const copy = COPY[language];
  const client = useQueryClient();
  // Observe the existing WebSocket-fed cache; this does not request /today.
  const subscribeToday = useCallback((notify: () => void) => {
    let active = true;
    const scheduledNotify = notifyManager.batchCalls(() => { if (active) notify(); });
    const unsubscribe = client.getQueryCache().subscribe(event => {
      const key = event.query.queryKey;
      if (key[0] === "challenges" && key[1] === "today" && key[2] === token &&
          (event.type === "updated" || event.type === "removed")) scheduledNotify();
    });
    return () => { active = false; unsubscribe(); };
  }, [client, token]);
  const readToday = useCallback(() => client.getQueryData<TodayChallenges>(["challenges", "today", token]), [client, token]);
  const today = useSyncExternalStore(subscribeToday, readToday, readToday);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [wake, setWake] = useState(0);
  const [active, setActive] = useState(AppState.currentState === "active");
  const keyRef = useRef("");
  const quietRef = useRef(0);
  const currentOffer = useRef<Awaited<ReturnType<typeof adsApi.challengeOffer>> | null>(null);
  const allowedRoute = ["/", "/challenges", "/games", "/profile"].includes(pathname) || (pathname.startsWith("/play/") && resultReady);
  const fullscreen = useStartup(s => s.fullscreen);
  const touring = useStep();
  const rafflePaused = useRafflePause();
  const enabled = authenticated && Boolean(token) && allowedRoute && !touring && !rafflePaused && (!fullscreen || busy);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => {
      setActive(state === "active");
      if (state === "active" && !busyRef.current) setWake(value => value + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!enabled || !active) { if (!busyRef.current) setVisible(false); return; }
    if (busyRef.current) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function check() {
      try {
        const offer = await adsApi.challengeOffer(token!);
        if (disposed || busyRef.current) return;
        currentOffer.current = offer;
        if (!offer.eligible || !offer.challengeSetId) {
          setVisible(false);
          const resetDelay = Date.parse(offer.resetsAt) - Date.parse(offer.serverNow);
          timer = setTimeout(() => setWake(value => value + 1), Math.max(1000, resetDelay));
          return;
        }
        const key = `logic-coin:challenge-ad-offer:v2:${userId}:${offer.rewardDayKey ?? offer.dayKey}:${offer.challengeSetId}`;
        const stored = Number(await AsyncStorage.getItem(key)) || 0;
        if (disposed || busyRef.current) return;
        if (keyRef.current !== key) quietRef.current = stored;
        keyRef.current = key;
        const delay = offerDelay(offer.availableAt, offer.serverNow, Math.max(stored, quietRef.current), Date.now());
        if (delay > 0) {
          setVisible(false);
          timer = setTimeout(() => setWake(value => value + 1), delay + 100);
        } else { setError(""); setVisible(true); }
      } catch { if (!disposed) setVisible(false); }
    }
    void check();
    return () => { disposed = true; if (timer) clearTimeout(timer); };
  }, [enabled, active, token, userId, today?.dayKey, today?.revision, today?.completedCount, today?.totalCount, wake]);

  const defer = (claimed = false) => {
    const offer = currentOffer.current;
    if (!claimed && token && offer?.rewardDayKey) {
      busyRef.current = true; setBusy(true);
      void adsApi.declineChallengeOffer(token, offer.rewardDayKey, offer.claimedCount).then(() => {
        setVisible(false); setWake(value => value + 1);
      }).catch(() => setError(copy.error)).finally(() => { busyRef.current = false; setBusy(false); });
      return;
    }
    quietRef.current = Date.now() + OFFER_COOLDOWN_MS;
    if (keyRef.current) void AsyncStorage.setItem(keyRef.current, String(quietRef.current)).catch(() => undefined);
    setVisible(false);
    setWake(value => value + 1);
  };
  const watch = async () => {
    if (busyRef.current || !token) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      const reward = await showVerifiedRewardedAd({ placement: "navigation-frequency", accessToken: token, claimCoins: true });
      if (!reward.receipt.completed || !reward.verified || reward.credited !== 45) throw new Error("not_rewarded");
      defer(true);
      void client.invalidateQueries({ queryKey: ["challenges", "today", token] });
    } catch { setError(copy.error); }
    finally { busyRef.current = false; setBusy(false); }
  };
  return <Modal visible={visible && enabled} transparent animationType="fade" statusBarTranslucent onRequestClose={() => { if (!busyRef.current) defer(); }}>
    <View style={styles.backdrop}><View style={[styles.card, { backgroundColor: theme.surfaceRaised }]}>
      <Ionicons name="play-circle" size={48} color={String(theme.primary)} />
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{copyContent(copy.title)}</Text>
      <Text style={[styles.body, { color: theme.textMuted }]}>{copyContent(copy.body)}</Text>
      {error ? <Text accessibilityRole="alert" style={[styles.body, { color: theme.text }]}>{copyContent(error)}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void watch()} style={[styles.watch, { backgroundColor: theme.primary }]}>
        {busy ? <ActivityIndicator color={String(theme.onPrimary)} /> : <Text style={[styles.label, { color: theme.onPrimary }]}>{copyContent(copy.watch)}</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => defer()} style={styles.skip}><Text style={{ color: theme.textMuted }}>{copyContent(copy.skip)}</Text></Pressable>
    </View></View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: "rgba(16,37,27,0.65)" },
  card: { width: "100%", maxWidth: 390, padding: 22, borderRadius: 28, alignItems: "center" },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center", marginTop: 12 },
  body: { fontSize: 13, lineHeight: 20, textAlign: "center", marginTop: 10 },
  watch: { width: "100%", minHeight: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", marginTop: 20, padding: 10 },
  label: { fontSize: 14, fontWeight: "800", textAlign: "center" }, skip: { padding: 16 },
});
