import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createActiveStartup, REWARD_OFFER_MS } from "../src/lib/active-startup";
import { batchCacheSnapshots, beginCacheBoot } from "../src/lib/cache-boot";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("spaces startup work and unlocks offers only after twenty foreground seconds", () => {
  const clock = createActiveStartup(Date.now);
  const changes: number[] = [];
  clock.useStatus.subscribe((state, previous) => {
    if (state.stage !== previous.stage) changes.push(state.stage);
  });
  clock.session("player", true);
  vi.advanceTimersByTime(8_000);
  clock.session("player", false);
  vi.advanceTimersByTime(55_000);
  clock.session("player", true);
  vi.advanceTimersByTime(11_999);
  expect(changes).toEqual([700, 3200, 4000, 5500, 7000, 10000]);
  vi.advanceTimersByTime(1);
  expect(clock.useStatus.getState().stage).toBe(20_000);
  expect(vi.getTimerCount()).toBe(0);
});

it("excludes a fullscreen ad and does not double-count overlapping app state changes", async () => {
  const clock = createActiveStartup(Date.now);
  clock.session("player", true);
  vi.advanceTimersByTime(2_700);
  let dismiss!: () => void;
  const pending = clock.duringAd(() => new Promise<void>(resolve => { dismiss = resolve; }));
  vi.advanceTimersByTime(10_000);
  clock.session("player", false);
  vi.advanceTimersByTime(30_000);
  clock.session("player", true);
  vi.advanceTimersByTime(8_000);
  expect(clock.useStatus.getState()).toMatchObject({ fullscreen: true, stage: 700 });
  dismiss();
  await pending;
  vi.advanceTimersByTime(17_299);
  expect(clock.useStatus.getState().stage).toBeLessThan(REWARD_OFFER_MS);
  vi.advanceTimersByTime(1);
  expect(clock.useStatus.getState()).toMatchObject({ fullscreen: false, stage: REWARD_OFFER_MS });
});

it("resets on logout, never on tab changes, and releases failed ads", async () => {
  const clock = createActiveStartup(Date.now);
  clock.session("first", true);
  vi.advanceTimersByTime(19_000);
  await expect(clock.duringAd(async () => { throw Error("no fill"); })).rejects.toThrow();
  clock.session("first", true);
  vi.advanceTimersByTime(1_000);
  expect(clock.useStatus.getState().stage).toBe(20_000);
  clock.session("", false);
  vi.advanceTimersByTime(30_000);
  clock.session("second", true);
  vi.advanceTimersByTime(19_999);
  expect(clock.useStatus.getState().stage).toBeLessThan(REWARD_OFFER_MS);
});

it("batches consecutive snapshots, flushes on background and drops work for a prior account", () => {
  const save = vi.fn();
  const snapshots = batchCacheSnapshots(save);
  for (let i = 0; i < 100; i++) snapshots.schedule();
  vi.advanceTimersByTime(300);
  expect(save).toHaveBeenCalledOnce();
  snapshots.schedule();
  snapshots.flush();
  snapshots.schedule();
  snapshots.cancel();
  vi.runAllTimers();
  expect(save).toHaveBeenCalledTimes(2);
});

it("releases the first screen once even when a cache read stalls", async () => {
  const ready = vi.fn(), loaded = vi.fn();
  beginCacheBoot(() => new Promise(resolve => setTimeout(() => resolve("old"), 5000)), loaded, ready, 650);
  await vi.advanceTimersByTimeAsync(650);
  expect(ready).toHaveBeenCalledOnce();
  await vi.runAllTimersAsync();
  expect(ready).toHaveBeenCalledOnce();
  expect(loaded).toHaveBeenCalledWith("old", true);
});
