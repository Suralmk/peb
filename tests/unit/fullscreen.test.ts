import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFullscreenWatcher,
  shouldHideForNotificationState,
} from "../../src/main/os/fullscreen-rule";

describe("shouldHideForNotificationState", () => {
  it("hides for busy, full-screen Direct3D and presentation mode", () => {
    expect([2, 3, 4].map(shouldHideForNotificationState)).toEqual([true, true, true]);
  });

  it("shows otherwise", () => {
    expect([0, 1, 5].map(shouldHideForNotificationState)).toEqual([false, false, false]);
  });
});

describe("createFullscreenWatcher", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports only changes", () => {
    const answers = [1, 3, 3, 1];
    const seen: boolean[] = [];
    const watcher = createFullscreenWatcher(
      () => answers.shift() ?? 1,
      (hidden) => seen.push(hidden),
    );
    vi.advanceTimersByTime(4000);
    watcher.dispose();
    expect(seen).toEqual([true, false]);
  });

  it("keeps the orb visible when the query fails", () => {
    const seen: boolean[] = [];
    const watcher = createFullscreenWatcher(
      () => {
        throw new Error("no shell32");
      },
      (hidden) => seen.push(hidden),
    );
    vi.advanceTimersByTime(3000);
    watcher.dispose();
    expect(seen).toEqual([]);
  });

  it("stops polling when disposed", () => {
    let calls = 0;
    const watcher = createFullscreenWatcher(
      () => {
        calls += 1;
        return 1;
      },
      () => undefined,
    );
    vi.advanceTimersByTime(2000);
    watcher.dispose();
    vi.advanceTimersByTime(5000);
    expect(calls).toBe(2);
  });
});
