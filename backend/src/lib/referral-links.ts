import { parseDayKey } from "./date.js";
import { ApiError } from "./api-error.js";

// Single-segment paths owned by the web app, deep links or the reverse proxy.
const reserved = new Set((
  "admin api assets index login register logout set-password sites-finish verify auth owner dev " +
  "account-deletion activity balance challenge-history challenges country friends games help-center help-article " +
  "invite language onboarding preview-games privacy raffle receipts settings telegram-login withdraw withdrawal-agreement " +
  "bonuses messages posts profile tasks player play practice home tabs updates miniapp home-preview landing-assets " +
  "live-studio hafta-omadi downloads youtube-bot-setup demo links help support oauth app referral share"
).split(" "));

export function linkName(input: unknown) {
  if (typeof input !== "string" || input.length > 256) return null;
  const slug = input.normalize("NFC");
  const key = slug.toLowerCase();
  if (!/^[\p{L}\p{N}][\p{L}\p{N}_-]{0,63}$/u.test(slug) || reserved.has(key)) return null;
  return { slug, key };
}

// One day document with up to 144 sparse counters in Asia/Tashkent (UTC+05).
export function visitTime(date: Date) {
  const local = new Date(date.getTime() + 5 * 3_600_000);
  return {
    day: local.toISOString().slice(0, 10),
    slot: local.getUTCHours() * 6 + Math.floor(local.getUTCMinutes() / 10)
  };
}

export function reportDay(input: unknown, now = new Date()) {
  const today = visitTime(now).day;
  if (input === undefined) return today;
  if (typeof input === "string" && input <= today) {
    try {
      parseDayKey(input);
      return input;
    } catch { /* Invalid calendar date. */ }
  }
  throw new ApiError(400, "invalid_day", "Выберите прошедший день или сегодня");
}

export function isVisit(method: string, purpose = "", userAgent = "") {
  return method === "GET" && !/prefetch|prerender|preview/i.test(purpose)
    && !/TelegramBot|WhatsApp|facebookexternalhit|Facebot|Twitterbot|Discordbot|Slackbot|LinkedInBot|Googlebot|YandexBot|bingbot|VKShare/i.test(userAgent);
}
