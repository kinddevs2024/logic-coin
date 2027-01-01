import { useCallback, useSyncExternalStore } from "react";
import { liveUpdatesConnected, subscribeToChallengeUpdates } from "@/lib/challenge-live-updates";

const serverSnapshot = () => false;
const noop = () => {};

export function useLiveUpdatesConnected(token: string | null | undefined) {
  const subscribe = useCallback((listener: () => void) => token
    ? subscribeToChallengeUpdates(token, event => { if (event.connected !== undefined) listener(); })
    : noop, [token]);
  const snapshot = useCallback(() => liveUpdatesConnected(token), [token]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
