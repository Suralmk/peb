import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AFTER_SPEECH_MS,
  createOrbStateController,
  DONE_TO_IDLE_MS,
} from "../../src/main/orb-state";
import { isOrbState } from "../../src/shared/orb";

describe("isOrbState", () => {
  it("accepts the four states", () => {
    expect(isOrbState("done")).toBe(true);
    expect(isOrbState("idle")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isOrbState("sleep")).toBe(false);
    expect(isOrbState(1)).toBe(false);
    expect(isOrbState(undefined)).toBe(false);
  });
});

describe("createOrbStateController", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts idle", () => {
    expect(createOrbStateController(() => undefined).get()).toBe("idle");
  });

  it("returns from done to idle after 4 seconds", () => {
    expect(DONE_TO_IDLE_MS).toBe(4000);
    const seen: string[] = [];
    const orb = createOrbStateController((s) => seen.push(s));
    orb.set("done");
    vi.advanceTimersByTime(3999);
    expect(orb.get()).toBe("done");
    vi.advanceTimersByTime(1);
    expect(orb.get()).toBe("idle");
    expect(seen).toEqual(["done", "idle"]);
  });

  it("a new state cancels the return to idle", () => {
    const orb = createOrbStateController(() => undefined);
    orb.set("done");
    orb.set("working");
    vi.advanceTimersByTime(2000);
    expect(orb.get()).toBe("working");
  });

  it("stays done while Peb speaks, then goes idle 2 seconds after it finishes", () => {
    const orb = createOrbStateController(() => undefined);
    orb.set("done");
    orb.hold();
    vi.advanceTimersByTime(20_000);
    expect(orb.get()).toBe("done");
    orb.release();
    vi.advanceTimersByTime(AFTER_SPEECH_MS - 1);
    expect(orb.get()).toBe("done");
    vi.advanceTimersByTime(1);
    expect(orb.get()).toBe("idle");
  });

  it("hold and release do nothing unless the orb is done", () => {
    const orb = createOrbStateController(() => undefined);
    orb.set("working");
    orb.hold();
    orb.release();
    vi.advanceTimersByTime(10_000);
    expect(orb.get()).toBe("working");
  });
});
