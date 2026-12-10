import { describe, expect, it } from "vitest";
import { createHoverTracker, isOverCore, parseHitArea } from "../../src/main/orb-hover";

// Orb window at (500, 700) on screen; the core is a 48 px circle at (316, 170) inside it.
const WINDOW = { x: 500, y: 700, width: 680, height: 240 };
const CORE = { x: 316, y: 170, width: 48, height: 48 };
const CENTRE = { x: 500 + 316 + 24, y: 700 + 170 + 24 };

function setup() {
  let cursor = { ...CENTRE };
  const interactive: boolean[] = [];
  let tick: (() => void) | undefined;
  let stopped = 0;
  const tracker = createHoverTracker({
    cursor: () => cursor,
    windowBounds: () => WINDOW,
    setInteractive: (on) => interactive.push(on),
    every: (fn) => {
      tick = fn;
      return () => {
        tick = undefined;
        stopped += 1;
      };
    },
  });
  return {
    tracker,
    interactive,
    moveTo: (x: number, y: number) => {
      cursor = { x, y };
    },
    tick: () => tick?.(),
    ticking: () => tick !== undefined,
    stopped: () => stopped,
  };
}

describe("isOverCore", () => {
  it("is true inside the circle and false outside it", () => {
    expect(isOverCore(CENTRE, WINDOW, CORE)).toBe(true);
    expect(isOverCore({ x: CENTRE.x + 20, y: CENTRE.y }, WINDOW, CORE)).toBe(true);
    expect(isOverCore({ x: CENTRE.x + 40, y: CENTRE.y }, WINDOW, CORE)).toBe(false);
    // The square's corner is outside the circle.
    expect(isOverCore({ x: CENTRE.x + 23, y: CENTRE.y + 23 }, WINDOW, CORE)).toBe(false);
  });
});

describe("createHoverTracker", () => {
  // Windows can stop passing mouse moves to the see-through orb window (after it was hidden and
  // shown again, the page never hears the mouse arrive), so main checks the real cursor itself.
  it("becomes clickable when the cursor is over the core, without any word from the page", () => {
    const t = setup();
    t.moveTo(0, 0);
    t.tracker.area(CORE);
    t.tracker.start();
    expect(t.interactive).toEqual([]);
    t.moveTo(CENTRE.x, CENTRE.y);
    t.tick();
    t.tick();
    expect(t.interactive).toEqual([true]);
  });

  it("lets clicks through again once the cursor leaves, and keeps checking", () => {
    const t = setup();
    t.tracker.area(CORE);
    t.tracker.start();
    t.tick();
    t.moveTo(CENTRE.x + 100, CENTRE.y);
    t.tick();
    expect(t.interactive).toEqual([true, false]);
    expect(t.ticking()).toBe(true);
  });

  it("works again after the orb was hidden and shown (the reported bug)", () => {
    const t = setup();
    t.tracker.area(CORE);
    t.tracker.start();
    t.tick();
    t.tracker.stop();
    expect(t.interactive).toEqual([true, false]);
    expect(t.ticking()).toBe(false);
    t.tracker.start();
    t.tick();
    expect(t.interactive).toEqual([true, false, true]);
  });

  it("uses one timer however often it is started, and nothing before the core is known", () => {
    const t = setup();
    t.tracker.start();
    t.tracker.start();
    t.tick();
    expect(t.interactive).toEqual([]);
    t.tracker.stop();
    expect(t.stopped()).toBe(1);
  });
});

describe("parseHitArea", () => {
  it("accepts a sensible rectangle and refuses anything else", () => {
    expect(parseHitArea(CORE)).toEqual(CORE);
    expect(parseHitArea({ ...CORE, width: Number.NaN })).toBeUndefined();
    expect(parseHitArea({ ...CORE, width: 0 })).toBeUndefined();
    expect(parseHitArea({ ...CORE, width: 5000 })).toBeUndefined();
    expect(parseHitArea("big")).toBeUndefined();
    expect(parseHitArea(true)).toBeUndefined();
  });
});
