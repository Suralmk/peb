import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOrbStateController } from "../../src/main/orb-state";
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

  it("returns from done to idle after 1500 ms", () => {
    const seen: string[] = [];
    const orb = createOrbStateController((s) => seen.push(s));
    orb.set("done");
    vi.advanceTimersByTime(1499);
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
});
