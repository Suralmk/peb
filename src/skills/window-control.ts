import { WINDOW_ACTIONS, type WindowAction } from "./capabilities";
import { oneOf, params } from "./schema";
import { defineSkill, done, failed } from "./skill";

const MESSAGES: Record<WindowAction, string> = {
  minimize: "Minimized the window.",
  maximize: "Maximized the window.",
  restore: "Restored the window.",
  "snap-left": "Moved the window to the left half.",
  "snap-right": "Moved the window to the right half.",
  "show-desktop": "Showing the desktop.",
};

export const windowControl = defineSkill({
  name: "window-control",
  group: "media-windows",
  description:
    "Arrange the window in front: minimize, maximize, restore, snap to the left or right half, or show the desktop.",
  examples: ["Minimize this", "Maximize the window", "Snap it left", "Show the desktop"],
  params: params({ action: oneOf(WINDOW_ACTIONS) }),
  run: async ({ action }, ctx) => {
    const moved = await ctx.windows.arrange(action);
    return moved ? done(MESSAGES[action]) : failed("There's no window in front for me to move.");
  },
});
