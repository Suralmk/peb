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

// The orb window lets clicks through except over the core. The page says when the mouse arrives;
// from then on the main process watches the real cursor, because Windows sends the page a false
// "mouse left" as soon as the window starts taking clicks (that made clicks on the orb fall
// through to whatever was behind it).
export function createHoverTracker(o: {
  cursor: () => Point;
  windowBounds: () => Rect;
  setInteractive: (interactive: boolean) => void;
  every: (fn: () => void, ms: number) => () => void;
}): { hover: (area: Rect) => void; stop: () => void } {
  let area: Rect | undefined;
  let cancel: (() => void) | undefined;

  const stop = (): void => {
    cancel?.();
    cancel = undefined;
    if (area !== undefined) o.setInteractive(false);
    area = undefined;
  };

  return {
    hover: (next) => {
      if (area === undefined) o.setInteractive(true);
      area = next;
      cancel ??= o.every(() => {
        if (area === undefined || !isOverCore(o.cursor(), o.windowBounds(), area)) stop();
      }, HOVER_CHECK_MS);
    },
    stop,
  };
}
