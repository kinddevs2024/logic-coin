import {useGameSession} from "../../session-context";
import { useUiCopy } from "@/components/localized-native";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { ZoomIn, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { GameHeader, GameRoot, HudStat, IntroScreen, ProgressBar, ResultScreen, impact, resolveArcadeSkin } from "./primitives";
import type { ArcadeGameProps } from "./types";
import { suggestedCoins } from "./utils";
import { strikeRules, strikeSpeed } from "./strike-rules";
import { useGameProgressStore } from "@/games/progress-store";
import { usePauseClock } from "@/games/pause-clock";

const GAME_ID = "strike" as const;
type Hit = "perfect" | "good" | "ok" | "miss";
const COLORS: Record<Hit, string> = { perfect: "#20E67A", good: "#FFD43B", ok: "#FF8A31", miss: "#FF2D2D" };
const LABELS: Record<Hit, string> = { perfect: "PERFECT", good: "GOOD", ok: "OK", miss: "MISS" };
const BASE_POINTS: Record<Hit, number> = { perfect: 1000, good: 500, ok: 150, miss: 0 };
const MULTIPLIERS = [1, 1, 1.5, 2, 2.5, 3];

function classify(position: number): Hit {
  const distance = Math.abs(position - 0.5);
  if (distance <= 0.08) return "perfect";
  if (distance <= 0.16) return "good";
  if (distance <= 0.28) return "ok";
  return "miss";
}

export function StrikeGame({ initialBestScore = 0, paused = false, skin, challengeMode = false, onExit, onComplete }: ArcadeGameProps) {
  const { copyText, copyContent } = useUiCopy();
  const tutorial=useGameSession()?.tutorial;
  const { attemptLimit, winningHits, perfectGradeHits, excellentGradeHits } = tutorial?{attemptLimit:1,winningHits:1,perfectGradeHits:1,excellentGradeHits:1}:strikeRules(challengeMode);
  const theme = resolveArcadeSkin(skin, "#FF2D2D", "#F0C040");
  const resultAccent = skin && skin.id !== "classic" ? theme.primary : "#F0C040";
  const tapAccent = skin && skin.id !== "classic" ? theme.secondary : "#F5F5F0";
  const [phase, setPhase] = useState<"intro" | "playing" | "result">("intro");
  const [position, setPosition] = useState(0);
  const [hits, setHits] = useState<Hit[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [feedback, setFeedback] = useState<{ hit: Hit; points: number } | null>(null);
  const [best, setBest] = useState(initialBestScore);
  const direction = useRef(1);
  const lastFrame = useRef(0);
  const gameStartedAt = useRef(0);
  const canTap = useRef(false);
  const finishing = useRef(false);
  const awardCoins = useGameProgressStore((state) => state.awardCoins);
  usePauseClock(paused, [lastFrame, gameStartedAt]);
  const buttonScale = useSharedValue(1);
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: buttonScale.value }] }));

  const currentSpeed = tutorial ? 0.45 : strikeSpeed(hits.length + 1);
  useEffect(() => {
    if (phase !== "playing" || paused) return;
    lastFrame.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = Math.min((now - lastFrame.current) / 1000, 0.05);
      lastFrame.current = now;
      setPosition((value) => {
        let next = value + direction.current * currentSpeed * delta;
        if (next >= 1) { next = 1; direction.current = -1; }
        if (next <= 0) { next = 0; direction.current = 1; }
        return next;
      });
    }, 16);
    return () => clearInterval(timer);
  }, [currentSpeed, paused, phase]);

  const start = useCallback(() => {
    finishing.current = false; canTap.current = true; direction.current = 1; gameStartedAt.current = Date.now();
    setHits([]); setScore(0); setCombo(0); setMaxCombo(0); setPosition(0); setFeedback(null); setPhase("playing");
  }, []);

  const finish = useCallback((finalHits: Hit[], finalScore: number, finalMaxCombo: number) => {
    if (finishing.current) return;
    finishing.current = true; canTap.current = false;
    const perfect = finalHits.filter((hit) => hit === "perfect").length;
    const won = finalHits.filter((hit) => hit !== "miss").length >= winningHits;
    setBest((value) => Math.max(value, finalScore));
    setPhase("result");
    onComplete?.({ gameId: GAME_ID, score: finalScore, won, durationMs: Date.now() - gameStartedAt.current, suggestedCoins: suggestedCoins(finalScore, won, "udar"), stats: { perfect, maxCombo: finalMaxCombo, attempts: finalHits.length } });
  }, [onComplete, winningHits]);

  useEffect(() => {
    if (!challengeMode || phase !== "playing" || paused) return;
    const timer = setInterval(() => {
      if (Date.now() - gameStartedAt.current >= 180_000) finish(hits, score, maxCombo);
    }, 250);
    return () => clearInterval(timer);
  }, [challengeMode, finish, hits, maxCombo, paused, phase, score]);

  useEffect(() => {
    if (!feedback || paused || phase !== "playing") return;
    const timer = setTimeout(() => {
      setFeedback(null);
      if (challengeMode && hits.length >= attemptLimit) finish(hits, score, maxCombo);
      else canTap.current = true;
    }, 520);
    return () => clearTimeout(timer);
  }, [attemptLimit, challengeMode, feedback, finish, hits, maxCombo, paused, phase, score]);

  const tap = () => {
    if (!canTap.current || feedback) return;
    canTap.current = false;
    const hit = classify(position);
    const nextCombo = hit === "miss" ? 0 : combo + 1;
    const nextMax = Math.max(maxCombo, nextCombo);
    const multiplier = MULTIPLIERS[Math.min(nextCombo, MULTIPLIERS.length - 1)] ?? 3;
    const points = Math.round(BASE_POINTS[hit] * multiplier);
    const nextScore = score + points;
    const nextHits = [...hits, hit].slice(challengeMode ? 0 : -38);
    if (!challengeMode) awardCoins("udar", suggestedCoins(nextScore, true, "udar") - suggestedCoins(score, true, "udar"));
    setHits(nextHits); setScore(nextScore); setCombo(nextCombo); setMaxCombo(nextMax); setFeedback({ hit, points });
    buttonScale.set(withSequence(withTiming(0.94, { duration: 70 }), withTiming(1, { duration: 150 })));
    impact(hit === "perfect" ? "success" : hit === "miss" ? "error" : "medium");
  };

  if (phase === "intro") return <GameRoot colors={["#160D0D", "#080808", "#0B0B0B"]} skin={skin}><GameHeader title="УДАР" accent={theme.primary} onExit={onExit} /><IntroScreen eyebrow="TIMING IS EVERYTHING" title="УДАР" subtitle="Останови стрелку в самом центре. Скорость будет расти после каждого удара." accent={tapAccent} onStart={start}><View style={styles.zoneLegend}>{(["perfect", "good", "ok", "miss"] as Hit[]).map((hit) => <View key={hit} style={[styles.legendChip, { borderColor: COLORS[hit] }]}><Text style={[styles.legendText, { color: COLORS[hit] }]}>{copyContent(LABELS[hit])}</Text></View>)}</View></IntroScreen></GameRoot>;

  const perfect = hits.filter((hit) => hit === "perfect").length;
  if (phase === "result") {
    const grade = perfect >= perfectGradeHits ? "ИДЕАЛЬНО" : perfect >= excellentGradeHits ? "ОТЛИЧНО" : hits.filter((hit) => hit !== "miss").length >= winningHits ? "ХОРОШО" : "ПРОМАХ";
    return <GameRoot colors={["#160D0D", "#080808", "#0B0B0B"]} skin={skin}><GameHeader title="УДАР" accent={resultAccent} onExit={onExit} /><ResultScreen title={grade} score={score} accent={resultAccent} onRestart={start} onExit={onExit} stats={[{ label: "Perfect", value: perfect }, { label: "Комбо", value: maxCombo }, { label: "Рекорд", value: Math.max(best, score) }]} /></GameRoot>;
  }

  const multiplier = MULTIPLIERS[Math.min(combo, MULTIPLIERS.length - 1)] ?? 3;
  return (
    <GameRoot colors={["#160D0D", "#080808", "#0B0B0B"]} skin={skin}>
      <GameHeader title="УДАР" accent={theme.primary} onExit={onExit} right={<Text style={[styles.speed, { color: theme.secondary }]}>×{copyContent(currentSpeed.toFixed(1))}</Text>} />
      <View style={styles.hud}><HudStat label="COIN" value={suggestedCoins(score, true, "udar")} color={theme.secondary} /><HudStat label="Комбо" value={`×${multiplier}`} /><HudStat label={challengeMode ? "Попытка" : "Режим"} value={challengeMode ? `${Math.min(attemptLimit, hits.length + (feedback ? 0 : 1))}/${attemptLimit}` : "∞"} /></View>
      {challengeMode ? <View style={styles.attempts}>{Array.from({ length: attemptLimit }, (_, index) => <View key={index} style={[styles.attempt, hits[index] && { backgroundColor: COLORS[hits[index]!] }]} />)}</View> : null}
      <View style={styles.stage}>
        <Text style={[styles.status, feedback && { color: COLORS[feedback.hit] }]}>{copyContent(feedback ? LABELS[feedback.hit] : "НАЖМИ В НУЖНЫЙ МОМЕНТ")}</Text>
        <View style={styles.track}>
          <LinearGradient
            pointerEvents="none"
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            locations={[0, 0.18, 0.35, 0.5, 0.65, 0.82, 1]}
            colors={[
              "rgba(255,45,45,0.34)",
              "rgba(255,80,42,0.46)",
              "rgba(255,212,59,0.55)",
              "rgba(32,230,122,0.82)",
              "rgba(255,212,59,0.55)",
              "rgba(255,80,42,0.46)",
              "rgba(255,45,45,0.34)",
            ]}
            style={styles.timingAura}
          />
          <View pointerEvents="none" style={styles.centerGlow} />
          <View style={styles.centerLine} />
          <View style={[styles.needle, { left: `${position * 100}%` as `${number}%` }, feedback && { backgroundColor: COLORS[feedback.hit], shadowColor: COLORS[feedback.hit] }]} />
        </View>
        <View style={styles.trackLabels}><Text style={styles.trackLabel}>{copyText("MISS")}</Text><Text style={[styles.trackLabel, { color: theme.secondary }]}>{copyText("PERFECT")}</Text><Text style={styles.trackLabel}>{copyText("MISS")}</Text></View>
        {feedback ? <Animated.View entering={ZoomIn.springify()} style={styles.scorePop}><Text style={[styles.scorePopText, { color: COLORS[feedback.hit] }]}>+{copyContent(feedback.points)}</Text></Animated.View> : <Text style={styles.bigScore}>{copyContent(score)}</Text>}
        <View style={styles.multiplierRow}><Text style={styles.multLabel}>{copyText("СКОРОСТЬ")}</Text><View style={{ flex: 1, minWidth: 0 }}><ProgressBar progress={(currentSpeed - 0.35) / 0.85} color={theme.primary} /></View><Text style={styles.multLabel}>×{copyContent(currentSpeed.toFixed(1))}</Text></View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={copyText("Удар")} onPress={tap} style={styles.tapWrap}><Animated.View style={[styles.tapButton, { backgroundColor: tapAccent, shadowColor: theme.primary }, buttonStyle]}><Text style={styles.tapText}>{copyText("УДАР")}</Text></Animated.View></Pressable>
    </GameRoot>
  );
}

const styles = StyleSheet.create({
  zoneLegend: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 7 },
  legendChip: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: "rgba(255,255,255,0.04)" },
  legendText: { fontSize: 9, fontWeight: "900", letterSpacing: 1.2 },
  speed: { color: "#F0C040", fontSize: 13, fontWeight: "900" },
  hud: { flexDirection: "row", gap: 8 },
  attempts: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 4, paddingVertical: 14 },
  attempt: { width: 18, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.10)" },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20 },
  status: { color: "rgba(255,255,255,0.48)", fontSize: 11, fontWeight: "900", letterSpacing: 2.5 },
  track: { width: "100%", maxWidth: 600, height: 62, borderRadius: 14, backgroundColor: "#111111", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", overflow: "hidden", position: "relative", shadowColor: "#20E67A", shadowOpacity: 0.32, shadowRadius: 20, shadowOffset: { width: 0, height: 0 } },
  timingAura: { ...StyleSheet.absoluteFill, opacity: 0.9 },
  centerGlow: { position: "absolute", left: "42%", width: "16%", top: -18, bottom: -18, borderRadius: 999, backgroundColor: "rgba(100,255,170,0.26)", shadowColor: "#20E67A", shadowOpacity: 0.95, shadowRadius: 22, shadowOffset: { width: 0, height: 0 } },
  centerLine: { position: "absolute", left: "50%", top: 6, bottom: 6, width: 2, backgroundColor: "#FFFFFF", opacity: 0.65 },
  needle: { position: "absolute", top: 4, bottom: 4, width: 5, marginLeft: -2.5, borderRadius: 3, backgroundColor: "#FFFFFF", shadowColor: "#FFFFFF", shadowOpacity: 0.8, shadowRadius: 8 },
  trackLabels: { width: "100%", maxWidth: 600, flexDirection: "row", justifyContent: "space-between", marginTop: -14 },
  trackLabel: { color: "rgba(255,255,255,0.24)", fontSize: 8, fontWeight: "900", letterSpacing: 1.4 },
  bigScore: { color: "#FFFFFF", fontSize: 62, fontWeight: "900", fontVariant: ["tabular-nums"] },
  scorePop: { minHeight: 74, justifyContent: "center" },
  scorePopText: { fontSize: 48, fontWeight: "900" },
  multiplierRow: { width: "100%", maxWidth: 320, flexDirection: "row", alignItems: "center", gap: 10 },
  multLabel: { color: "rgba(255,255,255,0.36)", fontSize: 9, fontWeight: "900" },
  tapWrap: { paddingVertical: 18 },
  tapButton: { minHeight: 76, borderRadius: 20, backgroundColor: "#F5F5F0", alignItems: "center", justifyContent: "center", shadowColor: "#FFFFFF", shadowOpacity: 0.12, shadowRadius: 18 },
  tapText: { color: "#080808", fontSize: 30, fontWeight: "900", letterSpacing: 5 },
});

export default StrikeGame;
