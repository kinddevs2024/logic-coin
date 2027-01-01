import type { InterstitialAdPlacement } from "./rewarded-ad";

type Transition = {
  nextGameKey: string | undefined;
  requestAd: (placement: InterstitialAdPlacement) => Promise<boolean>;
  navigate: (nextGameKey: string | undefined) => void;
};

// A completed game owns one transition, even when the player taps twice.
export function createChallengeTransition() {
  let started = false;

  return async ({ nextGameKey, requestAd, navigate }: Transition) => {
    if (started) return;
    started = true;
    try {
      if (nextGameKey) {
        try {
          await requestAd("challenge-transition");
        } catch {
          // An ad-provider failure must never prevent the next game from opening.
        }
      }
      navigate(nextGameKey);
    } catch (error) {
      started = false;
      throw error;
    }
  };
}

// A Next tap already attempted the ad. Mounting its target must not show it twice.
let preparedEntry: { day: string; game: string } | null = null;
export function prepareChallengeAdEntry(day: string, game: string) { preparedEntry = { day, game }; }
export function consumeChallengeAdEntry(day: string, game: string): boolean {
  const prepared = preparedEntry;
  preparedEntry = null;
  return prepared?.day === day && prepared.game === game;
}
