import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOrbVisibility } from "../../src/main/orb-visibility";

function fakeWindow() {
  const calls: string[] = [];
  return {
    calls,
    target: {
      hide: () => calls.push("hide"),
      showInactive: () => calls.push("showInactive"),
      sendVisible: (visible: boolean) => calls.push(`send:${String(visible)}`),
    },
  };
}

describe("createOrbVisibility", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("fades first, then hides the window after 350 ms", () => {
    const w = fakeWindow();
    const visibility = createOrbVisibility(w.target);
    visibility.set(false);
    expect(w.calls).toEqual(["send:false"]);
    vi.advanceTimersByTime(350);
    expect(w.calls).toEqual(["send:false", "hide"]);
  });

  it("shows the window without focus, then fades in", () => {
    const w = fakeWindow();
    const visibility = createOrbVisibility(w.target);
    visibility.set(false);
    vi.advanceTimersByTime(350);
    visibility.set(true);
    expect(w.calls).toEqual(["send:false", "hide", "showInactive", "send:true"]);
  });

  it("coming back during the fade cancels the hide", () => {
    const w = fakeWindow();
    const visibility = createOrbVisibility(w.target);
    visibility.set(false);
    vi.advanceTimersByTime(100);
    visibility.set(true);
    vi.advanceTimersByTime(1000);
    expect(w.calls).toEqual(["send:false", "send:true"]);
  });

  it("ignores repeats", () => {
    const w = fakeWindow();
    const visibility = createOrbVisibility(w.target);
    visibility.set(true);
    expect(w.calls).toEqual([]);
    expect(visibility.get()).toBe(true);
  });
});
