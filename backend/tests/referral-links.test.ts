import { describe, expect, it } from "vitest";
import { isVisit, linkName, reportDay, visitTime } from "../src/lib/referral-links.js";

describe("admin referral links", () => {
  it("normalizes identifiers while preserving the chosen spelling", () => {
    expect(linkName("Salom-2027_A")).toEqual({ slug: "Salom-2027_A", key: "salom-2027_a" });
    expect(linkName("Январь")?.key).toBe("январь");
    expect(linkName("A")).toBeTruthy();
    expect(linkName("ABC")?.key).toBe(linkName("abc")?.key);
  });
  it("leaves existing routes and special URLs alone", () => {
    for (const s of ["", null, ["hi"], "admin", "API", "login", "Hafta-Omadi", "profile", "invite",
      "live-studio", "messages", "games", "posts", "miniapp", "_expo", "../app", "/test", "a/b",
      "http://example.org", "x?y", "a#x", "my link", "%2f", "a".repeat(65)]) {
      expect(linkName(s)).toBeNull();
    }
  });
  it("uses Tashkent midnight and 10-minute boundaries", () => {
    expect(visitTime(new Date("2026-12-31T18:59:59.999Z"))).toEqual({day:"2026-12-31",slot:143});
    expect(visitTime(new Date("2026-12-31T19:00:00.000Z"))).toEqual({day:"2027-01-01",slot:0});
    expect(visitTime(new Date("2027-01-01T02:09:59.999Z")).slot).toBe(42);
    expect(visitTime(new Date("2027-01-01T02:10:00.000Z")).slot).toBe(43);
  });
  it("rejects invalid dates", () => {
    const now = new Date("2026-12-31T19:00:00.000Z");
    expect(reportDay(undefined, now)).toBe("2027-01-01");
    expect(reportDay("2024-02-29", now)).toBe("2024-02-29");
    for (const s of ["2027-01-02","2026-02-29","2026-13-01",{},["2025-12-01"]]) {
      expect(() => reportDay(s, now)).toThrow();
    }
  });
  it("counts regular navigations without counting probes and previews", () => {
    expect(isVisit("GET")).toBe(true);
    expect(isVisit("GET", "", "Mozilla/5.0 Telegram-Android")).toBe(true);
    expect(isVisit("HEAD")).toBe(false);
    expect(isVisit("GET", "prefetch;prerender")).toBe(false);
    expect(isVisit("GET", "", "TelegramBot (like TwitterBot)")).toBe(false);
  });
});
