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
  // Windows sends a false "mouse left" the moment the window starts taking clicks, so the
  // page's leave event can't be trusted. The real cursor decides.
  it("stays clickable while the cursor is really over the core", () => {
    const t = setup();
    t.tracker.hover(CORE);
    expect(t.interactive).toEqual([true]);
    t.tick();
    t.tick();
    expect(t.interactive).toEqual([true]);
    expect(t.ticking()).toBe(true);
  });

  it("lets clicks through again once the cursor leaves, and stops checking", () => {
    const t = setup();
    t.tracker.hover(CORE);
    t.moveTo(CENTRE.x + 100, CENTRE.y);
    t.tick();
    expect(t.interactive).toEqual([true, false]);
    expect(t.ticking()).toBe(false);
  });

  it("checks with one timer, however many hover messages arrive", () => {
    const t = setup();
    t.tracker.hover(CORE);
    t.tracker.hover(CORE);
    t.moveTo(0, 0);
    t.tick();
    expect(t.stopped()).toBe(1);
  });

  it("stops and lets clicks through when told to (orb hidden)", () => {
    const t = setup();
    t.tracker.hover(CORE);
    t.tracker.stop();
    expect(t.interactive).toEqual([true, false]);
    expect(t.ticking()).toBe(false);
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
