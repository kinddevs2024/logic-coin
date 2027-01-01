import {MiniLesson} from '@/components/mini-lesson';
import {Pet, useStep, stepTo, tour, restore, owner} from '@/components/petpal';
import { isTelegramMiniApp } from "@/lib/telegram-context";
import { useRafflePause } from "@/components/raffle-provider";
import { useUiCopy } from "@/components/localized-native";

import { isGameVisible } from "@/constants/game-availability";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, useLocalSearchParams, useNavigation, useRouter, type ErrorBoundaryProps } from "expo-router";
import { usePreventRemove, type NavigationAction } from "expo-router/react-navigation";
import type { ComponentType } from "react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HangmanResult } from "@/games/hangman/result";
import { AppFrame } from "@/components/app-frame";
import { ChallengeAppRequired } from "@/components/challenge-app-required";
import { GiftInventoryModal } from "@/components/gift-inventory-modal";
import { GameExitModal } from "@/components/game-exit-modal";
import { AppodealBannerSlot } from "@/components/appodeal-banner";
import { FortuneWheelModal } from "@/components/fortune-wheel-modal";
import { GAME_BY_KEY } from "@/constants/games";
import { gamesAById, type ArcadeGameAId, type ArcadeGameResult } from "@/games/arcade/a";
import { gamesBById, renderGameB, type ArcadeGameProps as ArcadeGameBProps, type ArcadeGameResult as ArcadeGameBResult, type GameBId } from "@/games/arcade/b";
import { cosmeticFor } from "@/games/cosmetics";
import { gameProgressFor, type GameId, type GameProgress, useGameProgressStore } from "@/games/progress-store";
import { gameCoinReward } from "@/games/rewards";
import { createGameExitSession } from "@/games/exit-session";
import { GameSessionContext } from "@/games/session-context";
import { useChallenges } from "@/hooks/use-challenges";
import { adsApi, ApiError, challengesApi } from "@/lib/api";
import { showVerifiedRewardedAd } from "@/lib/rewarded-ad-flow";
import { canOfferFortune, waitForFortuneSpin } from "@/lib/fortune-wheel";
import { useChallengeAdGate } from "@/lib/challenge-ad-offer";
import { createChallengeTransition } from "@/lib/challenge-transition-ad";
import { rewardedAds } from "@/lib/rewarded-ad";
import { useAppStore } from "@/store/app-store";
import type { GiftItem, GiftUseEffect } from "@/types";

// Each route loads only the selected game's code at startup.
const MergeScreen = lazy(() => import("@/app/games/2048"));
const BottleFlipScreen = lazy(() => import("@/games/bottle-flip/screen"));
const HangmanGame = lazy(() => import("@/games/hangman/game").then(module => ({ default: module.HangmanGame })));
const LightSequenceGame = lazy(() => import("@/games/light-sequence/game").then(module => ({ default: module.LightSequenceGame })));

type PlayMode = "practice" | "challenge";
type ResultView = {
  sessionId: string;
  attemptId?: string;
  score: number;
  coins: number;
  fortuneCoins?: number;
  previous: number;
  best: number;
  won: boolean;
  saving: boolean;
  message: string;
  checkpointReward: boolean;
  firstReplayAvailable: boolean;
};
type HostedGameResult = { score: number; won: boolean; durationMs: number; label: string };

const GAME_A_ALIASES: Partial<Record<string, ArcadeGameAId>> = {
  "one-second": "one-second",
  "color-focus": "color-stroop",
  tsvet: "color-stroop",
  "color-stroop": "color-stroop",
  "reflex-hit": "strike",
  udar: "strike",
  strike: "strike",
  "space-find-number": "find-number",
  "find-number": "find-number",
  "brain-training": "brain-training",
  "find-letter": "find-letter",
  "volt-match": "volt-match",
};

const GAME_B_ALIASES: Partial<Record<string, GameBId>> = {
  "geography-quiz": "geo-master",
  "geo-master": "geo-master",
  "volt-numbers": "volt-numbers",
  "math-quiz": "math-quiz",
  "math-duel": "math-duel",
  shadow: "shadow-match",
  "shadow-match": "shadow-match",
};

const PROGRESS_KEY_ALIASES: Partial<Record<string, GameId>> = {
  "color-focus": "tsvet",
  "color-stroop": "tsvet",
  tsvet: "tsvet",
  "reflex-hit": "udar",
  strike: "udar",
  udar: "udar",
  "find-number": "space-find-number",
  "space-find-number": "space-find-number",
  "geo-master": "geography-quiz",
  "geography-quiz": "geography-quiz",
  "shadow-match": "shadow",
  shadow: "shadow",
};

const CLASSIC_GAMES: Partial<Record<GameId, ComponentType>> = {
  "2048": MergeScreen,
};

function firstParam(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }

function ArcadeBRenderer({ gameId, gameProps }: { gameId: GameBId; gameProps: ArcadeGameBProps }) {
  return renderGameB(gameId, gameProps);
}

function GameLaunchFailure({ title, detail, retry, back }: { title: string; detail?: string; retry: () => void; back: () => void }) {
  const { copyText, copyContent } = useUiCopy();
  return <LinearGradient colors={["#182A21", "#0D1713"]} style={styles.fallback}>
    <Ionicons name="alert-circle-outline" size={46} color="#52E4B2" />
    <Text style={styles.fallbackTitle}>{copyText(title)}</Text>
    {detail ? <Text style={styles.fallbackText}>{copyContent(detail)}</Text> : null}
    <Pressable accessibilityRole="button" onPress={retry} style={styles.fallbackButton}><Text style={styles.fallbackButtonText}>{copyText("Повторить")}</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={back} style={styles.fallbackBackButton}><Text style={styles.fallbackBackText}>{copyText("Назад")}</Text></Pressable>
  </LinearGradient>;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string | string[] }>();
  return <GameLaunchFailure title="Не удалось открыть игру" retry={() => void retry()}
    back={() => router.replace(firstParam(mode) === "challenge" ? "/challenges" : "/games")} />;
}

export default function DynamicGameRoute() {
  const params = useLocalSearchParams<{ gameKey?: string | string[]; mode?: string | string[] }>();
  const step=useStep();
  if(firstParam(params.mode)==="tutorial" && (step!==40||tour.getState().game!==firstParam(params.gameKey)))return <Redirect href="/challenges" />;
  if(firstParam(params.mode)==="tutorial"){
    const key=firstParam(params.gameKey)??'';

    return <MiniLesson game={GAME_A_ALIASES[key]??GAME_B_ALIASES[key]??key}/>;
  }
  if (["fact", "facts"].includes(firstParam(params.gameKey) ?? "")) return <Redirect href="/games" />;
  if (Platform.OS === "web" && !isTelegramMiniApp() && firstParam(params.mode) === "challenge") return <AppFrame><ChallengeAppRequired /></AppFrame>;
  if (!isGameVisible(firstParam(params.gameKey) ?? "") && firstParam(params.mode) !== "tutorial" && firstParam(params.mode) !== "challenge") return <Redirect href="/games" />;
  // A replacement of the same dynamic route must get a fresh host, not only
  // a fresh child game with the previous host's completed/discarded session.
  return <PlayableGameRoute key={`${firstParam(params.mode)}:${firstParam(params.gameKey)}`} />;
}

function PlayableGameRoute() {
  const { copyText, copyContent } = useUiCopy();
  const params = useLocalSearchParams<{ gameKey?: string | string[]; mode?: string | string[] }>();
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const gameKey = firstParam(params.gameKey) ?? "";
  const training=firstParam(params.mode)==="tutorial";
  const mode: PlayMode = training||firstParam(params.mode) === "challenge" ? "challenge" : "practice";
  const arcadeAId = GAME_A_ALIASES[gameKey];
  const arcadeA = arcadeAId ? gamesAById[arcadeAId] : undefined;
  const ArcadeAComponent = arcadeA?.component;
  const arcadeBId = GAME_B_ALIASES[gameKey];
  const arcadeB = arcadeBId ? gamesBById[arcadeBId] : undefined;
  const classic = CLASSIC_GAMES[gameKey as GameId];
  const canPlay = gameKey === "bottle-flip" || gameKey === "hangman" || gameKey === "light-sequence" || Boolean(ArcadeAComponent || arcadeBId || classic);
  const supportsTimeExtension = Boolean(ArcadeAComponent || arcadeBId);
  const progressId = PROGRESS_KEY_ALIASES[gameKey] ?? (gameKey as GameId);
  const progress = useGameProgressStore((state) => gameKey ? gameProgressFor(state.games, progressId) : null);
  const hydrated = useGameProgressStore((state) => state.hydrated);
  const recordScore = useGameProgressStore((state) => state.recordScore);
  const challenges = useChallenges();
  const startChallenge = challenges.start;
  const accessToken = useAppStore((state) => state.accessToken);
  const authenticated = useAppStore((state) => state.authMode === "authenticated" && Boolean(state.accessToken));
  const setCoinBalance = useAppStore((state) => state.setCoinBalance);
  const [result, setResult] = useState<ResultView | null>(null);
  const [giftOpen, setGiftOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitGuardEnabled, setExitGuardEnabled] = useState(false);
  const pendingExitAction = useRef<NavigationAction | null>(null);
  const [extraTimeSeconds, setExtraTimeSeconds] = useState(0);
  const [sessionRevision, setSessionRevision] = useState(0);
  const [giftNotice, setGiftNotice] = useState("");
  const [adBusy, setAdBusy] = useState(false);
  const [fortuneVisible, setFortuneVisible] = useState(false);
  const [fortuneSpinning, setFortuneSpinning] = useState(false);
  const [fortuneBusy, setFortuneBusy] = useState(false);
  const [fortunePrize, setFortunePrize] = useState<string | null>(null);
  const fortuneSpinDone = useRef<(() => void) | null>(null);
  const completionGuard = useRef(false);
  const challengeStartGuard = useRef("");
  const sessionStartedAt = useRef(0);
  const classicBaseline = useRef<{ key: string; progress: Readonly<GameProgress> } | null>(null);
  const sessionId = `${mode}:${gameKey}:${sessionRevision}`;
  const { exitSession, transition } = useMemo(() => ({
    exitSession: createGameExitSession(sessionId),
    transition: createChallengeTransition(),
  }), [sessionId]);
  const activeResult = result?.sessionId === sessionId ? result : null;
  const rafflePaused = useRafflePause();
  const gamePaused = rafflePaused || giftOpen || fortuneVisible || fortuneBusy || exitOpen || Boolean(activeResult);
  const gameTitle = GAME_BY_KEY[gameKey]?.title ?? arcadeA?.title ?? arcadeB?.title ?? "Игра";
  const accent = GAME_BY_KEY[gameKey]?.color ?? arcadeA?.accent ?? arcadeB?.accent ?? "#007A57";
  const selectedSkin = cosmeticFor(progressId, progress?.selectedCosmetic ?? "classic");
  const challengeGames = challenges.today?.games ?? [];
  const currentChallengeGame = challengeGames.find((entry) => entry.key === gameKey);
  const currentChallengeIndex = challengeGames.findIndex((entry) => entry.key === gameKey);
  const nextChallengeGame = currentChallengeIndex >= 0
    ? [
        ...challengeGames.slice(currentChallengeIndex + 1),
        ...challengeGames.slice(0, currentChallengeIndex),
      ].find((entry) => entry.state.status !== "completed") ?? null
    : challengeGames.find((entry) => entry.key !== gameKey && entry.state.status !== "completed") ?? null;

  useEffect(() => {
    useChallengeAdGate.setState({ resultReady: false });
    completionGuard.current = false;
    sessionStartedAt.current = Date.now();
    return () => { useChallengeAdGate.setState({ resultReady: false }); };
  }, [gameKey, mode, sessionRevision]);

  useEffect(() => {
    exitSession.activate();
    return () => {
      exitSession.discard();
      fortuneSpinDone.current?.();
      fortuneSpinDone.current = null;
    };
  }, [exitSession]);

  // Unlike manually cancelling beforeRemove, this also prevents native-stack
  // removal, so its native and JS navigation state cannot diverge.
  usePreventRemove(!training && mode === "challenge" && exitGuardEnabled, ({ data }) => {
    if (!exitSession.requestExit()) { navigation.dispatch(data.action); return; }
    pendingExitAction.current = data.action;
    setExitOpen(true);
  });

  useEffect(() => {
    if (Platform.OS !== "web" || mode !== "challenge") return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!exitSession.needsConfirmation()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [exitSession, mode]);

  useEffect(() => {
    if (training || mode !== "challenge" || !authenticated || !canPlay) return;
    if (challengeStartGuard.current === gameKey) return;
    challengeStartGuard.current = gameKey;
    void startChallenge(gameKey).catch(() => undefined);
  }, [training,authenticated, canPlay, gameKey, mode, startChallenge]);

  const processResult = useCallback(async (
    gameResult: HostedGameResult,
    options: { persist: boolean; before?: Readonly<GameProgress> } = { persist: true },
  ) => {
    if (completionGuard.current || exitSession.isDiscarded()) return;
    completionGuard.current = true;
    setExitGuardEnabled(false);
    if(training){
      setTimeout(()=>{if(tour.getState().step===40&&tour.getState().game===gameKey&&owner()===tour.getState().owner){stepTo(5);router.replace('/challenges' as never)}},120);
      return;
    }
    const before = options.before ?? gameProgressFor(useGameProgressStore.getState().games, progressId);
    if (options.persist) recordScore(progressId, gameResult.score, gameResult.label, gameResult.won);
    const previewCoins = gameCoinReward(gameResult.score, false, progressId);
    const challengeEntry = challenges.today?.games.find((entry) => entry.key === gameKey);
    const isNewChallenge = challengeEntry?.state.status !== "completed";
    const completedAfterThisGame =
      (challenges.today?.completedCount ?? 0) + (isNewChallenge ? 1 : 0);
    const syncsPractice = mode === "practice" && authenticated && Boolean(accessToken);
    const showCompletionAds = async (attemptId?: string) => {
      if (exitSession.isDiscarded()) return;
      setAdBusy(true);
      try {
        if (mode === "practice") await rewardedAds.showInterstitial("game-complete").catch(() => false);
        if (canOfferFortune(authenticated, accessToken, attemptId) && !exitSession.isDiscarded()) {
          setFortunePrize(null);
          setFortuneVisible(true);
        }
      } finally {
        if (!exitSession.isDiscarded()) setAdBusy(false);
      }
    };
    setResult({ sessionId, score: gameResult.score, coins: mode === "practice" ? previewCoins : 0, previous: before.previousScore, best: Math.max(before.bestScore, gameResult.score), won: gameResult.won, saving: mode === "challenge" || syncsPractice, message: mode === "challenge" ? "Сохраняем результат" : syncsPractice ? "Начисляем награду" : "Прогресс сохранён", checkpointReward: gameKey !== "hangman" && mode === "challenge" && isNewChallenge && completedAfterThisGame === 3, firstReplayAvailable: gameKey !== "hangman" && mode === "challenge" && isNewChallenge && currentChallengeIndex === 0 });

    setExtraTimeSeconds(0);
    if (mode === "practice") {
      if (!authenticated || !accessToken) { await showCompletionAds(); return; }
      let savedAttemptId: string | undefined;
      try {
        const completed = await challengesApi.completePractice(gameKey, { score: gameResult.score, durationMs: gameResult.durationMs }, accessToken);
        savedAttemptId = completed.attempt.id;
        if (completed.coins) setCoinBalance(completed.coins.balance);
        setResult((current) => current?.sessionId === sessionId ? { ...current, attemptId: completed.attempt.id, coins: completed.attempt.coinsAwarded, saving: false, message: "Награда начислена" } : current);
      } catch {
        setResult((current) => current?.sessionId === sessionId ? { ...current, saving: false, message: "Результат сохранён на устройстве. Награда аккаунта не начислена." } : current);
      }
      await showCompletionAds(savedAttemptId);
      return;
    }
    try {
      const completed = await challenges.complete({ gameKey, score: gameResult.score, durationMs: gameResult.durationMs });
      useChallengeAdGate.setState({ resultReady: true });
      setResult((current) => current?.sessionId === sessionId ? { ...current, attemptId: completed.attempt.id, coins: completed.attempt.coinsAwarded, saving: false, message: "" } : current);
      await showCompletionAds(completed.attempt.id);
    } catch {
      completionGuard.current = false;
      setResult((current) => current?.sessionId === sessionId ? { ...current, saving: false, message: "Результат сохранён локально. Синхронизацию можно повторить." } : current);
    }
  }, [training,router,accessToken, authenticated, challenges, currentChallengeIndex, exitSession, gameKey, mode, progressId, recordScore, sessionId, setCoinBalance]);

  const onArcadeComplete = useCallback((gameResult: ArcadeGameResult) => {
    exitSession.complete(() => { void processResult({ score: gameResult.score, won: gameResult.won, durationMs: gameResult.durationMs, label: String(gameResult.stats.label ?? gameResult.gameId) }, { persist: true }); });
  }, [exitSession, processResult]);

  const onArcadeBComplete = useCallback((gameResult: ArcadeGameBResult) => {
    exitSession.complete(() => { void processResult({ score: gameResult.score, won: gameResult.won, durationMs: gameResult.durationMs, label: gameResult.gameId }, { persist: true }); });
  }, [exitSession, processResult]);

  const onLightSequenceComplete = useCallback((score: number, durationMs: number, won: boolean) => {
    if (mode === "practice") {
      // Practice starts another run after a mistake without opening the host's
      // result/ad flow. Save each finished run once while this route is active.
      if (!exitSession.isDiscarded()) recordScore("light-sequence", score, "light-sequence", won);
      return;
    }
    exitSession.complete(() => { void processResult({ score, won, durationMs, label: "light-sequence" }, { persist: true }); });
  }, [exitSession, mode, processResult, recordScore]);

  useEffect(() => {
    if (!classic || !hydrated || !progress) return;
    if (!classicBaseline.current || classicBaseline.current.key !== sessionId) {
      classicBaseline.current = { key: sessionId, progress };
      return;
    }
    const baseline = classicBaseline.current.progress;
    if (progress.plays > baseline.plays && !completionGuard.current) {
      classicBaseline.current = { key: sessionId, progress };
      const won = progress.wins > baseline.wins;
      exitSession.complete(() => { void processResult({ score: progress.previousScore, won, durationMs: Date.now() - sessionStartedAt.current, label: progress.lastResult || gameKey }, { persist: false, before: baseline }); });
      return;
    }
    classicBaseline.current = { key: sessionId, progress };
  }, [classic, exitSession, gameKey, hydrated, processResult, progress, sessionId]);

  const retry = () => {
    setExitGuardEnabled(false);
    completionGuard.current = false;
    setResult(null);
    setGiftNotice("");
    setExitOpen(false);
    setSessionRevision((value) => value + 1);
  };

  const exitGame = useCallback(() => {
    if(training){exitSession.discard();stepTo(4);router.replace("/challenges" as never);return}
    if (mode === "challenge" && exitSession.needsConfirmation()) {
      // Let usePreventRemove capture the real action for confirmed replay.
      router.replace("/challenges" as never);
      return;
    }
    exitSession.discard();
    router.replace(mode === "challenge" ? "/challenges" as never : "/games" as never);
  }, [training,exitSession, mode, router]);

  const confirmExit = () => {
    // Discard before navigation: late feedback timers must not submit a result.
    exitSession.discard();
    setExitGuardEnabled(false);
    useChallengeAdGate.setState({ resultReady: false });
    setExitOpen(false);
    setGiftOpen(false);
    const action = pendingExitAction.current;
    pendingExitAction.current = null;
    // Replay the captured action, including the hook's visited-route marker.
    // Dispatching a new replace here would re-trigger the confirmation guard.
    if (action) navigation.dispatch(action);
  };
  const stayInGame = () => {
    pendingExitAction.current = null;
    setExitOpen(false);
    exitSession.stay();
  };
  const markGameStarted = useCallback(() => { exitSession.start(); setExitGuardEnabled(true); }, [exitSession]);
  const giftsAvailable = !training && mode === "challenge" && (!authenticated || challenges.startedGameKey === gameKey);
  const sessionControls = useMemo(() => ({ tutorial:training, onStart: markGameStarted, onExit: exitGame, paused: gamePaused, gameKey: progressId, practiceCoins: mode === "practice" ? progress?.coins ?? 0 : undefined,
    headerAction: giftsAvailable ? <Pressable accessibilityRole="button" accessibilityLabel={copyText("Открыть подарки")} onPress={() => setGiftOpen(true)} style={({ pressed }) => [styles.giftButton, pressed && styles.pressed]}><Ionicons name="gift" color="#FFFFFF" size={20} /></Pressable> : null,
  }), [training,exitGame, gamePaused, giftsAvailable, markGameStarted, mode, progressId, progress?.coins, copyText]);

  const continueChallenge = async () => {
    if (!activeResult || activeResult.saving || adBusy || fortuneBusy || fortuneSpinning || exitSession.isDiscarded()) return;
    useChallengeAdGate.setState({ resultReady: false });
    setFortuneVisible(false);
    setFortuneSpinning(false);
    setGiftOpen(false);
    setExitOpen(false);
    setGiftNotice("");
    setAdBusy(true);
    try {
      await transition({
        nextGameKey: nextChallengeGame?.key,
        requestAd: placement => Platform.OS === "android" && !rafflePaused && activeResult.attemptId
          ? rewardedAds.showInterstitial(placement)
          : Promise.resolve(false),
        navigate: nextGameKey => {
          if (exitSession.isDiscarded()) return;
          if (nextGameKey) {
            router.replace({ pathname: "/play/[gameKey]", params: { gameKey: nextGameKey, mode: "challenge" } } as never);
          } else {
            router.replace("/challenges" as never);
          }
          exitSession.discard();
        },
      });
    } finally {
      setAdBusy(false);
    }
  };

  const applyGift = (gift: GiftItem, effect: GiftUseEffect) => {
    setGiftOpen(false);
    if (effect.kind === "hint") return;
    if (effect.kind === "time_extension") {
      setExtraTimeSeconds((value) => value + effect.additionalTimeSeconds);
      setGiftNotice(`+${effect.additionalTimeSeconds} секунд добавлено`);
      return;
    }
    if (effect.kind === "coin") {
      setCoinBalance(useAppStore.getState().coinBalance + effect.coinsCredited);
      setGiftNotice(`+${effect.coinsCredited} coin на балансе`);
      return;
    }
    completionGuard.current = false;
    setExtraTimeSeconds(0);
    setResult(null);
    setGiftNotice(`Повтор ×${effect.replayCount} активирован`);
    setSessionRevision((value) => value + 1);
  };

  const playFortune = async () => {
    if (fortuneBusy || fortuneSpinning) return;
    if (!accessToken || !activeResult?.attemptId || activeResult.saving) {
      setGiftNotice("Результат сохранён на устройстве. Награда аккаунта не начислена.");
      return;
    }
    setGiftNotice("");
    setFortuneBusy(true);
    try {
      const reward = await showVerifiedRewardedAd({
        placement: "fortune-wheel", accessToken, claimCoins: true,
        gameAttemptId: activeResult.attemptId,
        beforeShow: async (session) => {
          if (exitSession.isDiscarded()) throw new Error("session_closed");
          await waitForFortuneSpin((finish) => {
            setFortunePrize(`+${session.rewardCoins}`);
            fortuneSpinDone.current = finish;
            setFortuneSpinning(true);
          });
          fortuneSpinDone.current = null;
          if (exitSession.isDiscarded()) throw new Error("session_closed");
        },
      });
      if (!reward.receipt.completed || !reward.verified) throw new Error("rewarded_ad_incomplete");
      if (reward.coinBalance !== undefined) setCoinBalance(reward.coinBalance);
      if (reward.credited > 0) {
        setResult(current => current?.sessionId === sessionId ? { ...current, coins: current.coins + reward.credited, fortuneCoins: (current.fortuneCoins ?? 0) + reward.credited } : current);
        void queryClient.invalidateQueries({ queryKey: ["challenges"] });
      }
      setGiftNotice(reward.credited ? `Колесо: +${reward.credited} coin` : "Награда колеса получена");
      setFortuneVisible(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch {
      setGiftNotice("Реклама для колеса сейчас недоступна");
    } finally {
      setFortuneBusy(false);
      setFortuneSpinning(false);
    }
  };

  const claimCheckpointReward = async () => {
    if (!activeResult?.checkpointReward || adBusy) return;
    setAdBusy(true);
    try {
      const reward = await showVerifiedRewardedAd({
        placement: "challenge-third-game",
        accessToken,
        claimCoins: true,
      });
      if (!reward.receipt.completed || !reward.verified) throw new Error("rewarded_ad_incomplete");
      if (reward.coinBalance !== undefined) setCoinBalance(reward.coinBalance);
      setResult((current) => current ? {
        ...current,
        checkpointReward: false,
        message: reward.credited > 0 ? `+${reward.credited} coin за видео` : "Реклама просмотрена",
      } : current);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch {
      setResult((current) => current ? { ...current, message: "Реклама сейчас недоступна" } : current);
    } finally {
      setAdBusy(false);
    }
  };

  const replayWithAd = async () => {
    if (!activeResult?.firstReplayAvailable || adBusy) return;
    setAdBusy(true);
    try {
      const reward = await showVerifiedRewardedAd({
        placement: "challenge-first-replay",
        accessToken,
      });
      if (!reward.receipt.completed || !reward.verified) throw new Error("rewarded_ad_incomplete");
      if (authenticated && accessToken) {
        if (!reward.sessionId) throw new Error("rewarded_ad_not_verified");
        await adsApi.replay(reward.sessionId, gameKey, accessToken);
      }
      retry();
    } catch {
      setResult((current) => current ? { ...current, message: "Повтор за рекламу сейчас недоступен" } : current);
    } finally {
      setAdBusy(false);
    }
  };

  const retryPracticeWithAd = async () => {
    if (adBusy) return;
    setAdBusy(true);
    try {
      const reward = await showVerifiedRewardedAd({ placement: "practice-replay", accessToken });
      if (!reward.receipt.completed) throw new Error("rewarded_ad_incomplete");
      retry();
    } catch {
      setResult((current) => current ? { ...current, message: "Реклама сейчас недоступна" } : current);
    } finally {
      setAdBusy(false);
    }
  };

  let renderedGame = null;
  if (gameKey === "bottle-flip") {
    renderedGame = <BottleFlipScreen key={sessionId} challengeMode onExit={exitGame} onChallengeComplete={(score, durationMs, won) => { exitSession.complete(() => { void processResult({ score, won, durationMs, label: "bottle-flip" }, { persist: true }); }); }} />;
  } else if (gameKey === "hangman") {
    renderedGame = <HangmanGame key={sessionId} challengeMode={mode === "challenge"} hostPaused={gamePaused} onExit={exitGame} onComplete={(score, durationMs, won) => { exitSession.complete(() => { void processResult({ score, won, durationMs, label: "hangman" }, { persist: true }); }); }} />;
  } else if (gameKey === "light-sequence") {
    renderedGame = <LightSequenceGame key={sessionId} challengeMode={mode === "challenge"} paused={gamePaused} bestRounds={Math.floor((progress?.bestScore ?? 0) / 100)} onExit={exitGame} onComplete={onLightSequenceComplete} />;
  } else if (ArcadeAComponent) {
    renderedGame = <ArcadeAComponent key={sessionId} initialBestScore={progress?.bestScore ?? 0} extraTimeSeconds={extraTimeSeconds} challengeMode={mode === "challenge"} attemptLimit={currentChallengeGame?.attemptLimit} sessionKey={sessionId} paused={gamePaused} skin={selectedSkin} onExit={exitGame} onComplete={onArcadeComplete} />;
  } else if (arcadeBId) {
    renderedGame = (
      <View key={sessionId} style={styles.embeddedGame}>
        <ArcadeBRenderer gameId={arcadeBId} gameProps={{ initialBest: progress?.bestScore ?? 0, initialCoins: progress?.coins ?? 0, extraTimeSeconds, challengeMode: mode === "challenge", paused: gamePaused, skin: selectedSkin, onExit: exitGame, onFinish: onArcadeBComplete }} />
      </View>
    );
  } else if (classic) {
    const Classic = classic;
    renderedGame = <Classic key={sessionId} />;
  }

  if (!training && mode === "challenge" && authenticated && challenges.startFailedGameKey === gameKey) {
    return <GameLaunchFailure title="Не удалось запустить челлендж" detail={challenges.startError instanceof ApiError ? challenges.startError.message : undefined}
      retry={() => void startChallenge(gameKey).catch(() => undefined)} back={exitGame} />;
  }

  const waitingForChallenge = !training && canPlay && mode === "challenge" && authenticated && challenges.startedGameKey !== gameKey;

  if (!challenges.hydrated || !hydrated || waitingForChallenge) {
    return <LinearGradient colors={["#182A21", "#0D1713"]} style={styles.fallback}><ActivityIndicator size="large" color={accent} /><Text style={styles.fallbackTitle}>{copyText(mode === "challenge" ? "Запускаем челлендж" : "Запускаем игру")}</Text><Text style={styles.fallbackText}>{copyText("Подготавливаем игровую сессию")}</Text><Pressable accessibilityRole="button" onPress={exitGame} style={styles.fallbackButton}><Text style={styles.fallbackButtonText}>{copyText("Назад")}</Text></Pressable></LinearGradient>;
  }

  if (!renderedGame) {
    return <LinearGradient colors={["#182A21", "#0D1713"]} style={styles.fallback}><Ionicons name="game-controller-outline" size={48} color="#52E4B2" /><Text style={styles.fallbackTitle}>{copyText("Игра не подключена")}</Text><Text style={styles.fallbackText}>{copyContent(gameKey || "Неизвестный ключ")}</Text><Pressable onPress={exitGame} style={styles.fallbackButton}><Text style={styles.fallbackButtonText}>{copyText("Назад")}</Text></Pressable></LinearGradient>;
  }

  return (
    <GameSessionContext.Provider value={sessionControls}>
    <View style={styles.host}>
      <View style={styles.embeddedGame} pointerEvents={gamePaused ? "none" : "auto"}>
        <Suspense fallback={<View style={styles.fallback}><ActivityIndicator size="large" color="#52E4B2" /></View>}>
          {renderedGame}
        </Suspense>
      </View>
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {giftNotice ? <Animated.View entering={FadeInDown.springify()} style={[styles.notice, { top: Math.max(insets.top + 60, 68) }]}><Text style={styles.noticeText}>{copyContent(giftNotice)}</Text></Animated.View> : null}
      </View>
      {gameKey === "hangman" ? activeResult && !fortuneVisible && !giftOpen ? <HangmanResult
        value={activeResult} challengeMode={mode === "challenge"} hasNextGame={Boolean(nextChallengeGame)} adBusy={adBusy}
        fortuneAvailable={Boolean(authenticated && activeResult.attemptId && !activeResult.fortuneCoins)}
        onFortune={() => setFortuneVisible(true)} onReplay={() => void replayWithAd()} onRetry={() => void retryPracticeWithAd()}
        onGifts={() => setGiftOpen(true)} onNext={() => void continueChallenge()}
        onExit={() => router.replace(mode === "challenge" ? "/challenges" as never : "/games" as never)}
      /> : null : <>
      <GameResultModal
        title={gameTitle}
        accent={accent}
        value={activeResult ? { ...activeResult, score: Math.max(0, activeResult.coins), previous: Math.max(0, gameCoinReward(activeResult.previous, false, progressId)), best: Math.max(0, gameCoinReward(activeResult.best, false, progressId)) } : null}
        adBusy={adBusy}
        challengeMode={mode === "challenge"}
        nextLabel={nextChallengeGame ? "Следующая игра" : "К челленджам"}
        onCheckpoint={() => void claimCheckpointReward()}
        onReplayAd={() => void replayWithAd()}
        onRetry={() => void retryPracticeWithAd()}
        onGifts={() => setGiftOpen(true)}
        onNext={() => void continueChallenge()}
        onExit={() => router.replace(mode === "challenge" ? "/challenges" as never : "/games" as never)}
      />
      </>}
      <FortuneWheelModal paper={gameKey === "hangman"} visible={fortuneVisible} selected={fortunePrize} spinning={fortuneSpinning} busy={fortuneBusy} notice={giftNotice} onSpin={() => void playFortune()} onSpinEnd={() => { const done = fortuneSpinDone.current; fortuneSpinDone.current = null; done?.(); }} onDismiss={() => setFortuneVisible(false)} />
      <GiftInventoryModal visible={giftOpen && mode === "challenge"} sessionReady={giftsAvailable && !activeResult} completed={Boolean(activeResult && !activeResult.saving)} supportsTimeExtension={supportsTimeExtension} gameKey={gameKey} onClose={() => setGiftOpen(false)} onUse={applyGift} />
      <GameExitModal visible={exitOpen} title={gameTitle} onStay={stayInGame} onExit={confirmExit} />
    </View>
    </GameSessionContext.Provider>
  );
}

function GameResultModal({ title, accent, value, adBusy, challengeMode, nextLabel, onCheckpoint, onReplayAd, onRetry, onGifts, onNext, onExit }: { title: string; accent: string; value: ResultView | null; adBusy: boolean; challengeMode: boolean; nextLabel: string; onCheckpoint: () => void; onReplayAd: () => void; onRetry: () => void; onGifts: () => void; onNext: () => void; onExit: () => void }) {
  const { copyText, copyContent } = useUiCopy();
  if (!value) return null;
  const content = (
      <View style={styles.resultBackdrop}>
{value ? <Animated.View entering={FadeIn.duration(180)} style={styles.resultOuter}><BlurView tint="dark" intensity={74} style={styles.resultCard}><LinearGradient colors={[`${accent}32`, "rgba(255,255,255,0.02)"]} style={StyleSheet.absoluteFill} /><View style={[styles.resultBadge, { backgroundColor: accent }]}><Ionicons name={value.won ? "trophy" : "sparkles"} size={28} color="#082219" /></View><Text style={styles.resultGame}>{copyContent(title)}</Text><Text style={styles.resultTitle}>{copyContent(value.won ? "ОТЛИЧНАЯ ИГРА" : "РЕЗУЛЬТАТ ГОТОВ")}</Text>{value.saving ? <ActivityIndicator accessibilityLabel={copyText("Сохраняем награду")} size="large" color={accent} style={styles.pendingReward} /> : <Text style={[styles.resultScore, { color: accent }]}>{copyContent(value.score)}</Text>}<Text style={styles.resultScoreLabel}>{copyText("COIN")}</Text><View style={styles.resultStats}><ResultStat label="Предыдущий coin" value={value.previous} /><ResultStat label="Лучший coin" value={value.best} /><ResultStat label="Получено" value={value.saving ? "…" : `+${value.coins}`} suffix="coin" accent={accent} detail={!value.saving && (value.fortuneCoins ?? 0) > 0 ? `+${value.fortuneCoins} coin из фортуны` : undefined} /></View>{(value.saving || value.message) ? <View style={styles.saveState}>{value.saving ? <ActivityIndicator size="small" color={accent} /> : <Ionicons name="checkmark-circle" size={17} color="#54D7A4" />}<Text style={styles.saveText}>{copyContent(value.message)}</Text></View> : null}{value.checkpointReward ? <Pressable disabled={adBusy || value.saving} onPress={onCheckpoint} style={({ pressed }) => [styles.doubleButton, { backgroundColor: accent }, pressed && styles.pressed, (adBusy || value.saving) && styles.disabled]}>{adBusy ? <ActivityIndicator color="#082219" /> : <><Ionicons name="play-circle" color="#082219" size={21} /><Text style={styles.doubleText}>{copyText("СМОТРЕТЬ РЕКЛАМУ · +75 COIN")}</Text></>}</Pressable> : null}{challengeMode ? <>{value.firstReplayAvailable ? <Pressable disabled={adBusy || value.saving} onPress={onReplayAd} style={({ pressed }) => [styles.giftResultButton, pressed && styles.pressed, (adBusy || value.saving) && styles.disabled]}><Ionicons name="play-circle-outline" color="#FFFFFF" size={19} /><Text style={styles.secondaryText}>{copyText("Смотреть рекламу и сыграть ещё раз")}</Text></Pressable> : null}<Pressable disabled={value.saving} onPress={onGifts} style={({ pressed }) => [styles.giftResultButton, pressed && styles.pressed, value.saving && styles.disabled]}><Ionicons name="gift-outline" color="#FFFFFF" size={19} /><Text style={styles.secondaryText}>{copyText("Подарки и повтор")}</Text></Pressable><AppodealBannerSlot placement="challenge-result" /><Pressable disabled={value.saving || adBusy} onPress={onNext} style={({ pressed }) => [styles.nextButton, { backgroundColor: accent }, pressed && styles.pressed, value.saving && styles.disabled]}><Text style={styles.nextText}>{copyContent(nextLabel.toUpperCase())}</Text><Ionicons name="arrow-forward" color="#082219" size={20} /></Pressable></> : <View style={styles.resultButtons}><Pressable disabled={adBusy} onPress={onRetry} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed, adBusy && styles.disabled]}>{adBusy ? <ActivityIndicator color="#FFFFFF" /> : <><Ionicons name="play-circle-outline" color="#FFFFFF" size={18} /><Text style={styles.secondaryText}>{copyText("Смотреть рекламу и повторить игру")}</Text></>}</Pressable><Pressable onPress={onExit} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}><Ionicons name="grid-outline" color="#FFFFFF" size={18} /><Text style={styles.secondaryText}>{copyText("Все игры")}</Text></Pressable></View>}</BlurView></Animated.View> : null}
      </View>
  );
  // The wheel/ad owns a native window. Keep Android results in the route so
  // replacing the route cannot leave an empty stacked Modal window behind.
  return Platform.OS === "android"
    ? <View accessibilityViewIsModal style={styles.androidResultLayer}>{content}</View>
    : <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onExit}>{content}</Modal>;
}

function ResultStat({ label, value, suffix, accent, detail }: { label: string; value: string | number; suffix?: string; accent?: string; detail?: string }) {
  const { copyContent } = useUiCopy();
  return <View style={styles.resultStat}><Text style={styles.resultStatLabel}>{copyContent(label)}</Text><View style={styles.resultStatValueRow}><Text numberOfLines={1} style={[styles.resultStatValue, accent ? { color: accent } : null]}>{copyContent(value)}</Text>{suffix ? <Text style={[styles.resultSuffix, accent ? { color: accent } : null]}>{copyContent(suffix)}</Text> : null}</View>{detail ? <Text style={{ color: accent ?? "#9FE6C5", fontSize: 11, lineHeight: 15, marginTop: 4 }}>{copyContent(detail)}</Text> : null}</View>;
}

const styles = StyleSheet.create({
  host: { flex: 1, backgroundColor: "#09120E" },
  embeddedGame: { flex: 1 },
  hostActions: { position: "absolute", right: 14, left: 72, zIndex: 40, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8 },
  modePill: { height: 38, paddingHorizontal: 12, borderRadius: 19, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "rgba(16,37,27,0.76)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#FF526A", shadowColor: "#FF526A", shadowOpacity: 0.8, shadowRadius: 7 },
  modeText: { color: "#FFFFFF", fontSize: 8, fontWeight: "900", letterSpacing: 1.4 },
  giftButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(16,37,27,0.82)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)", shadowColor: "#000000", shadowOpacity: 0.28, shadowRadius: 12 },
  pressed: { transform: [{ scale: 0.95 }], opacity: 0.86 },
  disabled: { opacity: 0.55 },
  notice: { position: "absolute", alignSelf: "center", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14, backgroundColor: "rgba(16,37,27,0.92)", borderWidth: 1, borderColor: "rgba(0,122,87,0.32)" },
  noticeText: { color: "#CDE9D8", fontSize: 11, fontWeight: "800" },
  fallback: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  fallbackTitle: { color: "#FFFFFF", fontSize: 24, fontWeight: "900", textAlign: "center" },
  fallbackText: { color: "rgba(255,255,255,0.75)", fontSize: 14, textAlign: "center" },
  fallbackBackButton: { padding: 14, minWidth: 160, alignItems: "center" },
  fallbackBackText: { color: "#CDE9D8", fontSize: 14, fontWeight: "800" },
  fallbackButton: { marginTop: 12, minWidth: 180, padding: 15, borderRadius: 16, alignItems: "center", backgroundColor: "#52E4B2" },
  fallbackButtonText: { color: "#09120E", fontSize: 13, fontWeight: "900" },
  // On React Native Web, Modal can inherit the narrow game route width. Pin
  // the result layer to the browser viewport so it covers the entire screen.
  resultBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    backgroundColor: "rgba(16,37,27,0.72)",
    zIndex: 1_000,
    ...(Platform.OS === "web"
      ? ({ position: "fixed", top: 0, right: 0, bottom: 0, left: 0, width: "100vw", height: "100vh" } as unknown as ViewStyle)
      : {}),
  },
  resultOuter: { width: "100%", maxWidth: 430, ...(Platform.OS === "web" ? { maxHeight: "90vh", overflowY: "auto" } as unknown as ViewStyle : {}) },
  pendingReward: { height: 94, justifyContent: "center" },
  androidResultLayer: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 20 },
  resultCard: { overflow: "hidden", alignItems: "center", borderRadius: 32, padding: 22, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", backgroundColor: "rgba(16,37,27,0.94)" },
  resultBadge: { width: 58, height: 58, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 13, transform: [{ rotate: "-4deg" }] },
  resultGame: { color: "rgba(255,255,255,0.42)", fontSize: 10, fontWeight: "900", letterSpacing: 2.2, textTransform: "uppercase" },
  resultTitle: { color: "#FFFFFF", fontSize: 27, fontWeight: "900", letterSpacing: -0.6, textAlign: "center", marginTop: 4 },
  resultScore: { fontSize: 72, lineHeight: 78, fontWeight: "900", fontVariant: ["tabular-nums"], marginTop: 4 },
  resultScoreLabel: { color: "rgba(255,255,255,0.30)", fontSize: 8, fontWeight: "900", letterSpacing: 3, marginTop: -9 },
  resultStats: { width: "100%", flexDirection: "row", gap: 7, marginTop: 20 },
  resultStat: { flex: 1, minWidth: 0, alignItems: "center", paddingHorizontal: 5, paddingVertical: 11, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  resultStatLabel: { color: "rgba(255,255,255,0.34)", fontSize: 8, fontWeight: "900", textTransform: "uppercase" },
  resultStatValueRow: { flexDirection: "row", alignItems: "baseline", gap: 3, marginTop: 4 },
  resultStatValue: { color: "#FFFFFF", fontSize: 20, fontWeight: "900", fontVariant: ["tabular-nums"] },
  resultSuffix: { color: "#FFFFFF", fontSize: 8, fontWeight: "900" },
  saveState: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 11 },
  saveText: { flexShrink: 1, color: "rgba(255,255,255,0.48)", fontSize: 10, fontWeight: "700", textAlign: "center" },
  doubleButton: { width: "100%", minHeight: 54, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 5 },
  doubleText: { color: "#082219", fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  nextButton: { width: "100%", minHeight: 54, borderRadius: 18, marginTop: 9, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  nextText: { color: "#082219", fontSize: 12, fontWeight: "900", letterSpacing: 1.1 },
  resultButtons: { width: "100%", flexDirection: "row", gap: 8, marginTop: 9 },
  giftResultButton: { width: "100%", minHeight: 50, borderRadius: 17, marginTop: 7, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "rgba(255,255,255,0.075)", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)" },
  secondaryButton: { flex: 1, minHeight: 50, borderRadius: 17, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "rgba(255,255,255,0.075)", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)" },
  secondaryText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", flexShrink: 1, textAlign: "center" },
});
