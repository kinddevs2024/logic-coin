import { useEffect } from "react";
import { AppState, NativeModules, Platform } from "react-native";
import { request } from "./api";

export function useRevenueSync(account: string | undefined, token: string | null | undefined) {
  useEffect(() => {
    const ads = Platform.OS === "android" && NativeModules.YandexAds;
    if (!ads?.bindRevenueAccount) return;
    ads.bindRevenueAccount(account && token ? account : "");
    if (!account || !token) return;
    let lastDay = -1;
    let stopped = false, busy = false;
    async function flush() {
      if (stopped || busy || !token || !account) return;
      busy = true;
      try {
        const batch = (JSON.parse(await ads.readRevenue(account)) as string[]).map(s => JSON.parse(s));
        const today = Math.floor((Date.now() + 18000000) / 86400000);
        if ((!batch.length && lastDay === today) || stopped) return;
        const result = await request<{received: boolean}>("/ads/impressions", {
          method: "POST", token, skipAuthRefresh: true,
          body: JSON.stringify({ account, batch })
        });
        if (!stopped && result.received) {
          lastDay = today;
          if (batch.length) ads.ackRevenue(account, batch.map(row => row.id));
        }
      } catch { /* The native queue survives network outages and app restarts. */ }
      finally { busy = false; }
    }
    void flush();
    const timer = setInterval(() => { if (AppState.currentState === "active") void flush(); }, 30000);
    const sub = AppState.addEventListener("change", () => void flush());
    return () => { stopped = true; clearInterval(timer); sub.remove(); ads.bindRevenueAccount(""); };
  }, [account, token]);
}
