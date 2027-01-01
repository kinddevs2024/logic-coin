import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef } from "react";

export type ActivityRulePeriod = "week" | "month";
const periods = ["week", "month"] as const;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function nextActivityReminderAt(period: ActivityRulePeriod, acknowledgedAt: number) {
  if (period === "week") return acknowledgedAt + WEEK_MS;

  const date = new Date(acknowledgedAt);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + 1);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return date.getTime();
}

function storageKey(userId: string, period: ActivityRulePeriod) {
  return "lc-activity-rules:" + userId + ":" + period;
}

export function useActivityRuleReminders(userId: string | undefined) {
  const state = useRef<{
    userId: string;
    loaded: boolean;
    next: Partial<Record<ActivityRulePeriod, number>>;
    dismissed: Set<ActivityRulePeriod>;
  } | null>(null);

  useEffect(() => {
    if (!userId) return;
    const account = { userId, loaded: false, next: {} as Partial<Record<ActivityRulePeriod, number>>, dismissed: new Set<ActivityRulePeriod>() };
    state.current = account;
    void AsyncStorage.multiGet(periods.map(period => storageKey(userId, period)))
      .then(entries => {
        periods.forEach((period, index) => {
          const next = Number(entries[index]?.[1]);
          if (next > 0 && Number.isFinite(next) && account.next[period] === undefined) account.next[period] = next;
        });
      })
      .catch(() => undefined)
      .finally(() => { account.loaded = true; });
    return () => { state.current = null; };
  }, [userId]);

  const shouldOffer = useCallback((period: ActivityRulePeriod) => {
    const account = state.current;
    return account?.userId === userId && !!account?.loaded && !account.dismissed.has(period)
      && Date.now() >= (account.next[period] ?? 0);
  }, [userId]);

  const dismiss = useCallback((period: ActivityRulePeriod) => {
    const account = state.current;
    if (account?.userId === userId) account?.dismissed.add(period);
  }, [userId]);

  const acknowledge = useCallback((period: ActivityRulePeriod) => {
    const account = state.current;
    if (!userId || account?.userId !== userId) return;
    const next = nextActivityReminderAt(period, Date.now());
    account.next[period] = next;
    account.dismissed.delete(period);
    void AsyncStorage.setItem(storageKey(userId, period), String(next)).catch(() => {});
  }, [userId]);

  return { shouldOffer, dismiss, acknowledge };
}
