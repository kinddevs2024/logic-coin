import { request } from "./api";
import { formatNotificationTime } from "./notification-time";

export type EligiblePayout = { id: string; recipient: string; amountCents: number; paidAt: string };
export type Receipt = (EligiblePayout & { standalone?: false; version: number }) | { id: string; standalone: true; paidAt: string; version: number };
type Page<T> = { rows: T[]; next: string | null };
const endpoint = "/payout-receipts";
const cursor = (before?: string) => before ? "?before=" + encodeURIComponent(before) : "";
export const receiptsApi = {
  list: (token: string, before?: string, options?: { limit: number; signal?: AbortSignal }) => request<Page<Receipt>>(
    endpoint + "?includeStandalone=1"
      + (options ? "&limit=" + options.limit : "")
      + (before ? "&before=" + encodeURIComponent(before) : ""),
    { token, signal: options?.signal },
  ),
  eligible: (token: string, before?: string) => request<Page<EligiblePayout>>(endpoint + "/eligible" + cursor(before), { token }),
  image: (token: string, id: string) => request<{ image: string }>(endpoint + "/" + encodeURIComponent(id) + "/image", { token }),
  publish: (token: string, withdrawalId: string, image: string) => request<{ id: string }>(endpoint, {
    token, method: "POST", body: JSON.stringify({ withdrawalId, image, permission: true }),
  }),
  publishStandalone: (token: string, image: string) => request<{ id: string }>(endpoint + "/standalone", {
    token, method: "POST", body: JSON.stringify({ image, permission: true }),
  }),
  edit: (token: string, id: string, version: number, image: string) => request<{ id: string }>(endpoint + "/" + encodeURIComponent(id), {
    token, method: "PATCH", body: JSON.stringify({ version, image, permission: true }),
  }),
};
export function receiptTime(value: string, language: "ru" | "uz" | "en", timeFormat: "12" | "24") {
  const date = new Date(value);
  const formatted = formatNotificationTime(value, { language, uses24hourClock: timeFormat === "24" });
  return formatted && date.toDateString() === new Date().toDateString()
    ? ({ ru: "Сегодня", uz: "Bugun", en: "Today" }[language] + ", " + formatted) : formatted;
}
