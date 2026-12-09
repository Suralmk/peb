import type { Rectangle } from "electron";

// Wide enough for the listening pill to grow to the 640 px column (phase 6).
export const ORB_WINDOW_SIZE = { width: 680, height: 240 } as const;

// Centred in the work area, with the window's bottom on the work area's bottom (the taskbar's top).
export function computeOrbBounds(workArea: Rectangle): Rectangle {
  return {
    x: workArea.x + Math.floor((workArea.width - ORB_WINDOW_SIZE.width) / 2),
    y: workArea.y + workArea.height - ORB_WINDOW_SIZE.height,
    width: ORB_WINDOW_SIZE.width,
    height: ORB_WINDOW_SIZE.height,
  };
}
