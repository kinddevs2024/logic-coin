import {seenHomeTours,shouldShowHomeTour} from "@/lib/home-tour-state";
import { useUiCopy } from "@/components/localized-native";

import { meApi } from "@/lib/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState, type RefObject } from "react";
import { AccessibilityInfo, Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useIsFocused } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";
import { AppText } from "@/components/app-text";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useAppStore } from "@/store/app-store";


import { Image, Text } from 'react-native';
import { router } from 'expo-router';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { clips } from './tour-clips';

const copy = {
  "uz": {
    "skip": "O‘tkazib yuborish",
    "back": "Orqaga",
    "next": "Keyingi",
    "done": "Topshiriqlar",
    "steps": [
      [
        "Birinchi o‘yin",
        "Salom! Birga boshlaymiz. Bugungi topshiriqlardan bitta o‘yin tanlaymiz. O‘yin tugagach, qancha tanga yig‘ganingni shu idishda ko‘rasan."
      ],
      [
        "Reyting",
        "Bu yerda o‘z o‘rningni ko‘rasan. Birinchi o‘yinda boshqalardan o‘zib ketish shart emas. Avval bitta topshiriqni bajarib ko‘r."
      ],
      [
        "O‘yin tanla",
        "Pastdagi «Topshiriqlar» tugmasini bos. Ro‘yxatdan o‘yin tanla, uning shartini o‘qi va o‘yin kartasini bos."
      ]
    ]
  },
  "ru": {
    "skip": "Пропустить",
    "back": "Назад",
    "next": "Далее",
    "done": "К заданиям",
    "steps": [
      [
        "Первая игра",
        "Привет! Давай выберем одну игру из заданий на сегодня. После игры загляни в эту банку. Здесь видно, сколько монет ты собрал."
      ],
      [
        "Твоё место",
        "Это рейтинг игроков. Для начала не нужно никого обгонять. Попробуй выполнить одно задание."
      ],
      [
        "Выбери игру",
        "Нажми «К заданиям» внизу. Выбери игру из списка, прочитай условие и нажми на карточку игры."
      ]
    ]
  },
  "en": {
    "skip": "Skip",
    "back": "Back",
    "next": "Next",
    "done": "See tasks",
    "steps": [
      [
        "Your first game",
        "Hi! Let’s pick one game from today’s tasks. After you play, check this jar to see how many coins you’ve collected."
      ],
      [
        "Your rank",
        "This shows where you stand among other players. You don’t need to beat anyone to get started. Just try one task."
      ],
      [
        "Pick a game",
        "Tap “See tasks” below. Pick a game from the list, read the goal, then tap the game card."
      ]
    ]
  }
};

function Guide({ text, source, reduced }: { text: string; source?: number; reduced: boolean }) {
  const player = useAudioPlayer(source ?? null, {updateInterval: 80});
  const status = useAudioPlayerStatus(player);
  const [count, show] = useState(reduced ? text.length : 1);
  useEffect(() => {
    if (source) player.play();
  }, [source, player]);
  useEffect(() => {
    if (reduced) { show(text.length); return; }
    if (source && status.duration > 0) {
      show(status.didJustFinish ? text.length : Math.ceil(text.length * status.currentTime / status.duration));
      return;
    }
    const timer = setInterval(() => show(n => {
      if (n >= text.length) clearInterval(timer);
      return Math.min(n + 2, text.length);
    }), 40);
    return () => clearInterval(timer);
  }, [text, reduced, source, status.duration, status.currentTime, status.didJustFinish]);
  return <View style={{flexDirection:'row',gap:10,marginTop:8}}>
    <View>
      <Image source={require('../../assets/tour/guide.jpg')} style={{width:76,height:82,borderRadius:20}} />
      {source ? <Pressable accessibilityRole="button" accessibilityLabel={status.playing ? "Ⅱ" : "▶"} onPress={() => {
        if (status.playing) player.pause();
        else if (status.didJustFinish || status.currentTime >= status.duration - .1) void player.seekTo(0).then(() => player.play());
        else player.play();
      }}><AppText style={{textAlign:'center',padding:10}}>{status.playing ? 'Ⅱ' : '▶'}</AppText></Pressable> : null}
    </View>
    <View style={{flex:1}}><AppText accessibilityLabel={text} style={styles.body}>{text.slice(0,count)}<Text style={{color:"transparent"}}>{text.slice(count)}</Text></AppText></View>
  </View>;
}
type Target = RefObject<View | null>;
export function HomeTutorial({ targets, scrollRef, scrollY, onActiveChange }: {
  targets: Target[]; scrollRef: RefObject<ScrollView | null>; scrollY: RefObject<number>; onActiveChange: (active: boolean) => void;
}) {
  const { copyContent } = useUiCopy();
  const theme = useAppTheme();
  const language = useAppStore(s => s.language) ?? "uz";
  const userId = useAppStore(s => s.user.id);
  const auth = useAppStore(s => s.authMode);
  const focused = useIsFocused();
  const key = auth === "authenticated" && userId ? `logic-coin:home-tour:v2:${userId}` : auth === "guest" ? "logic-coin:home-tour:v2:guest" : null;
  const c = copy[language];
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [cardHeight, setCardHeight] = useState(280);
  const [cardX] = useState(() => new Animated.Value(0));
  const [cardY] = useState(() => new Animated.Value(0));
  const [ready, setReady] = useState(false);
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [bounds] = useState(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), w: new Animated.Value(0), h: new Animated.Value(0) }));
  const [opacity] = useState(() => new Animated.Value(0));
  const active = focused && activeKey === key && key !== null;
  function rememberOnAccount() {
    const state=useAppStore.getState();
    if(!key||!userId)return;
    seenHomeTours.add(key);
    if(state.user.id===userId&&state.user.preferences)useAppStore.setState(current=>({user:{...current.user,preferences:{...current.user.preferences!,homeIntroSeen:true}}}));
    if(!state.accessToken||state.authMode!=="authenticated"||state.user.id!==userId)return;
    void meApi.updatePreferences({homeIntroSeen:true},state.accessToken).then(preferences=>{
      if(useAppStore.getState().user.id===userId)useAppStore.setState(current=>({user:{...current.user,preferences:{...current.user.preferences,...preferences,homeIntroSeen:true}}}));
    }).catch(()=>{});
  }
  useEffect(()=>{
    let cancelled=false;
    if(key)void(async()=>{
      const localDone=await AsyncStorage.getItem(key).catch(()=>null);
      const state=useAppStore.getState();
      const cached=state.user.id===userId?state.user.preferences?.homeIntroSeen:undefined;
      const alreadySeen=seenHomeTours.has(key)||localDone==="done"||cached===true;
      const preferences=!alreadySeen&&state.accessToken&&auth==="authenticated"?await meApi.preferences(state.accessToken).catch(()=>null):null;
      if(cancelled)return;
      setStep(0);setReady(false);setCheckedKey(key);
      const show=!alreadySeen&&shouldShowHomeTour({local:localDone,cached,remote:preferences?.homeIntroSeen,guest:auth==="guest"});
      setActiveKey(show?key:null);
      // Seen means shown once, not only finishing the last step. Closing/reopening
      // the app halfway through must not restart the tour at every sign-in.
      if(show||alreadySeen||preferences?.homeIntroSeen){
        seenHomeTours.add(key);void AsyncStorage.setItem(key,"done").catch(()=>{});
        if(!preferences?.homeIntroSeen)rememberOnAccount();
      }
    })();
    return()=>{cancelled=true;};
  // Access token refresh must not reset a tutorial already on screen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[key]);
  useEffect(() => { onActiveChange(active || Boolean(key && checkedKey !== key)); return () => onActiveChange(false); }, [active, key, checkedKey, onActiveChange]);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    opacity.setValue(0);
    const fallback = setTimeout(() => {
      if (cancelled) return;
      cardX.setValue((width - Math.min(width >= 1000 ? 360 : 440, width - 32)) / 2);
      cardY.setValue(Math.max(8, (height - cardHeight) / 2));
      opacity.setValue(1);
      setReady(true);
    }, 1500);
    const measure = () => targets[[0,2,1][step]].current?.measureInWindow((x, y, w, h) => {
      if (cancelled || w <= 0 || h <= 0) return;
      clearTimeout(fallback);
      const top = Math.max(12, Math.min(y - 6, height - 290));
      const values = { x: Math.max(8, x - 6), y: top, w: Math.min(w + 12, width - 16), h: Math.max(36, Math.min(h + 12, height - (width >= 1000 ? 24 : cardHeight + 40) - top)) };
      Animated.parallel(Object.entries(values).map(([name, value]) => Animated.timing(bounds[name as keyof typeof bounds], { toValue: value, duration: reduced || !ready ? 0 : 280, useNativeDriver: false }))).start();
      const cardWidth = Math.min(width >= 1000 ? 360 : 440, width - 32);
      Animated.parallel([
        Animated.timing(cardX, { toValue: width >= 1000 && step !== 1 ? (step === 0 ? width - cardWidth - 28 : 28) : (width - cardWidth) / 2, duration: reduced || !ready ? 0 : 280, useNativeDriver: false }),
        Animated.timing(cardY, { toValue: width >= 1000 && step !== 1 ? Math.min(120, height - cardHeight - 24) : height - cardHeight - 24, duration: reduced || !ready ? 0 : 280, useNativeDriver: false })
      ]).start();
      setReady(true);
      Animated.timing(opacity, { toValue: 1, duration: reduced ? 0 : 220, useNativeDriver: Platform.OS !== "web" }).start();
      AccessibilityInfo.announceForAccessibility(`${step + 1} / 3. ${c.steps[step][0]}. ${c.steps[step][1]}`);
    });
    timer = setTimeout(() => {
      targets[[0,2,1][step]].current?.measureInWindow((_x, y) => {
        if (cancelled) return;
        scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + y - 80), animated: !reduced });
        timer = setTimeout(measure, reduced ? 50 : 450);
      });
    }, 100);
    return () => { cancelled = true; clearTimeout(timer); clearTimeout(fallback); };
    // Target refs are stable; measuring again is needed only for the active step or viewport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, step, width, height, reduced, language, cardHeight]);
  const finish = () => {
    if (key) void AsyncStorage.setItem(key, "done").catch(() => {});
    rememberOnAccount();
    setActiveKey(null); setReady(false); scrollRef.current?.scrollTo({ y: 0, animated: !reduced });
  };
  return <Modal visible={active} transparent animationType={reduced ? "none" : "fade"} onRequestClose={finish} statusBarTranslucent>
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {ready ? <>
        <Animated.View style={[styles.shade, { left: 0, right: 0, top: 0, height: bounds.y }]} />
        <Animated.View style={[styles.shade, { left: 0, top: bounds.y, width: bounds.x, height: bounds.h }]} />
        <Animated.View style={[styles.shade, { left: Animated.add(bounds.x, bounds.w), right: 0, top: bounds.y, height: bounds.h }]} />
        <Animated.View style={[styles.shade, { left: 0, right: 0, top: Animated.add(bounds.y, bounds.h), bottom: 0 }]} />
        <Animated.View pointerEvents="none" style={[styles.highlight, { left: bounds.x, top: bounds.y, width: bounds.w, height: bounds.h, borderColor: theme.primary }]} />
      </> : <View style={[StyleSheet.absoluteFill, styles.shade]} />}
      <Animated.View onLayout={event => setCardHeight(event.nativeEvent.layout.height)} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, left: cardX, top: cardY, opacity: ready ? 1 : 0, width: Math.min(width >= 1000 ? 360 : 440, width - 32), maxHeight: height * 0.5 }]}>
        <ScrollView bounces={false}>
          <AppText muted style={styles.label}>Logic Coin · {step + 1} / 3</AppText>
          <Animated.View style={{ opacity }}>
            <AppText accessibilityRole="header" style={styles.title}>{copyContent(c.steps[step][0])}</AppText>
            {active && ready ? <Guide key={language + step} text={c.steps[step][1]} source={clips[language + "-"+ (step+1)]} reduced={reduced} /> : null}
          </Animated.View>
        </ScrollView>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={finish} style={styles.secondary}><AppText muted>{copyContent(c.skip)}</AppText></Pressable>
          {step > 0 ? <Pressable accessibilityRole="button" onPress={() => setStep(s => s - 1)} style={styles.secondary}><AppText>{copyContent(c.back)}</AppText></Pressable> : null}
          <Pressable accessibilityRole="button" disabled={!ready} onPress={() => { if (step === 2) { finish(); router.push("/challenges" as never); } else setStep(s => s + 1); }} style={({ pressed }) => [styles.next, { backgroundColor: theme.primary, opacity: pressed ? 0.82 : 1 }]}><AppText color={String(theme.onPrimary)} style={{ fontWeight: "700" }}>{copyContent(step === 2 ? c.done : c.next)}</AppText></Pressable>
        </View>
      </Animated.View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  shade: { position: "absolute", backgroundColor: "rgba(16,37,27,0.68)" },
  highlight: { position: "absolute", borderWidth: 3, borderRadius: 24 },
  card: { position: "absolute", alignSelf: "center", borderRadius: 26, borderWidth: 1, padding: 14, gap: 10 },
  label: { fontSize: 12, lineHeight: 18 }, title: { fontSize: 24, lineHeight: 30, fontWeight: "800", marginTop: 12 },
  body: { fontSize: 15, lineHeight: 22, marginTop: 10 }, actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 4 },
  secondary: { paddingVertical: 12, paddingHorizontal: 4 }, next: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 22 }
});
