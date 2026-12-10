import { isRecord } from "../shared/validate";

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; width: number; height: number };

export const HOVER_CHECK_MS = 50;

// Is the cursor (screen coordinates) over the round core? `area` is the core's box inside the
// orb window, as the page measured it.
export function isOverCore(cursor: Point, windowBounds: Rect, area: Rect): boolean {
  const radius = Math.min(area.width, area.height) / 2;
  const cx = windowBounds.x + area.x + area.width / 2;
  const cy = windowBounds.y + area.y + area.height / 2;
  return Math.hypot(cursor.x - cx, cursor.y - cy) <= radius;
}

const MAX_SIDE = 1000;

export function parseHitArea(value: unknown): Rect | undefined {
  if (!isRecord(value)) return undefined;
  const { x, y, width, height } = value;
  const nums = [x, y, width, height];
  if (!nums.every((n) => typeof n === "number" && Number.isFinite(n))) return undefined;
  const rect = { x, y, width, height } as Rect;
  if (rect.width <= 0 || rect.height <= 0 || rect.width > MAX_SIDE || rect.height > MAX_SIDE) {
    return undefined;
  }
  return rect;
}

// The orb window lets clicks through except over the core. Main checks the real cursor against
// the core's box (which the page reports) while the orb is shown, and makes the window take
// clicks only while the cursor is over it. It can't wait for the page to say the mouse arrived:
// Windows can stop passing mouse moves to a see-through window that was hidden and shown again,
// and then the orb never took a click (the v0.1.0 bug).
export function createHoverTracker(o: {
  cursor: () => Point;
  windowBounds: () => Rect;
  setInteractive: (interactive: boolean) => void;
  every: (fn: () => void, ms: number) => () => void;
}): { area: (area: Rect) => void; start: () => void; stop: () => void } {
  let area: Rect | undefined;
  let cancel: (() => void) | undefined;
  let interactive = false;

  const set = (next: boolean): void => {
    if (next === interactive) return;
    interactive = next;
    o.setInteractive(next);
  };
  const check = (): void => {
    set(area !== undefined && isOverCore(o.cursor(), o.windowBounds(), area));
  };

  return {
    // The core's box in the window (CSS px), from the page.
    area: (next) => {
      area = next;
    },
    start: () => {
      cancel ??= o.every(check, HOVER_CHECK_MS);
    },
    stop: () => {
      cancel?.();
      cancel = undefined;
      set(false);
    },
  };
}
