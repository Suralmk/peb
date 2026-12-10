import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTimers, timerMessage } from "../../src/main/timers";

const file = () => join(mkdtempSync(join(tmpdir(), "peb-timers-")), "timers.json");

describe("createTimers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires after the minutes asked, once, and forgets the timer", () => {
    const fired: string[] = [];
    const timers = createTimers({ file: file(), onFire: (label) => fired.push(label) });
    timers.start(2, "tea");
    vi.advanceTimersByTime(2 * 60_000 - 1);
    expect(fired).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(fired).toEqual(["tea"]);
    expect(timers.count()).toBe(0);
  });

  it("is saved, so a restart picks it up again", () => {
    const f = file();
    createTimers({ file: f, onFire: () => undefined }).start(10, "call mum");
    const fired: string[] = [];
    const again = createTimers({ file: f, onFire: (label) => fired.push(label) });
    again.load();
    expect(again.count()).toBe(1);
    vi.advanceTimersByTime(10 * 60_000);
    expect(fired).toEqual(["call mum"]);
  });

  it("a timer that ended while Peb was closed fires at once on start", () => {
    const f = file();
    createTimers({ file: f, onFire: () => undefined }).start(1, "");
    vi.setSystemTime(new Date("2026-12-10T11:00:00Z"));
    const fired: string[] = [];
    const again = createTimers({ file: f, onFire: (label) => fired.push(label) });
    again.load();
    vi.advanceTimersByTime(0);
    expect(fired).toEqual([""]);
  });

  it("cancels every timer and says how many there were", () => {
    const f = file();
    const fired: string[] = [];
    const timers = createTimers({ file: f, onFire: (label) => fired.push(label) });
    timers.start(1, "a");
    timers.start(5, "b");
    expect(timers.cancelAll()).toBe(2);
    vi.advanceTimersByTime(10 * 60_000);
    expect(fired).toEqual([]);
    expect(JSON.parse(readFileSync(f, "utf8"))).toEqual([]);
  });

  it("a missing or broken file means no timers", () => {
    const f = file();
    expect(existsSync(f)).toBe(false);
    const timers = createTimers({ file: f, onFire: () => undefined });
    timers.load();
    expect(timers.count()).toBe(0);
    writeFileSync(f, "{not json");
    timers.load();
    expect(timers.count()).toBe(0);
    writeFileSync(f, JSON.stringify([{ label: 5, endsAt: "soon" }]));
    timers.load();
    expect(timers.count()).toBe(0);
  });
});

describe("timerMessage", () => {
  it("plain words with or without a label", () => {
    expect(timerMessage("")).toBe("Time's up.");
    expect(timerMessage("call mum")).toBe("Time to call mum.");
  });
});
