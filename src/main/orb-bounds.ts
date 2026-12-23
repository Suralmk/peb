import type { Rectangle } from "electron";
import type { OrbPosition } from "../shared/settings";

// Wide enough for the listening pill to grow to the 640 px column (phase 6), and tall enough for
// the longest answer on several lines above the largest orb (v0.3.2).
export const ORB_WINDOW_SIZE = { width: 680, height: 560 } as const;

// For left and right, the orb's centre sits this far from the work area edge
// (16 px margin plus room for the largest orb's ribbons).
export const ORB_EDGE_OFFSET = 16 + 75;

// The window's bottom sits on the work area's bottom (the taskbar's top). The orb is drawn at the
// window's horizontal centre, so the window is placed by where the orb's centre should be.
export function computeOrbBounds(workArea: Rectangle, position: OrbPosition = "center"): Rectangle {
  const half = ORB_WINDOW_SIZE.width / 2;
  const x =
    position === "left"
      ? workArea.x + ORB_EDGE_OFFSET - half
      : position === "right"
        ? workArea.x + workArea.width - ORB_EDGE_OFFSET - half
        : workArea.x + Math.floor((workArea.width - ORB_WINDOW_SIZE.width) / 2);
  return {
    x,
    y: workArea.y + workArea.height - ORB_WINDOW_SIZE.height,
    width: ORB_WINDOW_SIZE.width,
    height: ORB_WINDOW_SIZE.height,
  };
}
