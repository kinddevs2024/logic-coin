import { create } from "zustand";

export const ADS_INIT_MS = 700;
export const INTERSTITIAL_MS = 3_200;
export const NOTICES_MS = 4_000;
export const BACKUP_ADS_MS = 5_500;
export const INBOX_PREFETCH_MS = 7_000;
export const REWARDED_MS = 10_000;
export const REWARD_OFFER_MS = 20_000;
const stages = [ADS_INIT_MS, INTERSTITIAL_MS, NOTICES_MS, BACKUP_ADS_MS, INBOX_PREFETCH_MS, REWARDED_MS, REWARD_OFFER_MS];

// One clock for the session. Changing tabs must neither restart the grace
// period nor count time spent in the background or a fullscreen ad.
export function createActiveStartup(now: () => number = () => performance.now()) {
  const useStatus = create(() => ({ account: "", stage: 0, fullscreen: false }));
  let active = false;
  let ads = 0;
  let elapsed = 0;
  let since: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function reschedule(account = useStatus.getState().account) {
    const time = now();
    clearTimeout(timer);
    if (since !== undefined) elapsed += Math.max(0, time - since);
    if (account !== useStatus.getState().account) elapsed = 0;
    const next = stages.find(ms => ms > elapsed);
    const stage = stages.filter(ms => ms <= elapsed).at(-1) ?? 0;
    since = undefined;
    if (account && active && !ads && next !== undefined) {
      since = time;
      timer = setTimeout(reschedule, Math.ceil(next - elapsed));
    }
    useStatus.setState({ account, stage, fullscreen: ads > 0 });
  }
  return {
    useStatus,
    session(account: string, foreground: boolean) {
      active = foreground;
      reschedule(account);
    },
    async duringAd<T>(show: () => Promise<T>) {
      ads++;
      reschedule();
      try { return await show(); }
      finally { ads--; reschedule(); }
    },
  };
}

export const startup = createActiveStartup();
export const useStartup = startup.useStatus;
