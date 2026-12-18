import { int, oneOf, optional, params } from "./schema";
import { defineSkill, done, failed } from "./skill";

const STEP = 10;
const NOT_SUPPORTED = "I can only change the brightness of a built-in screen, like a laptop's.";

// Sets the screen brightness to a level, or a step brighter or dimmer.
export const brightness = defineSkill({
  name: "brightness",
  group: "system-controls",
  description:
    "Set the screen brightness to a level from 0 to 100, or make it a step brighter or dimmer.",
  examples: ["Brightness to 50", "Make the screen brighter", "Dim the screen"],
  params: params({
    level: optional(int({ min: 0, max: 100 })),
    change: optional(oneOf(["up", "down"])),
  }),
  run: async ({ level, change }, ctx) => {
    if ((level === undefined) === (change === undefined)) {
      return failed("Tell me a level from 0 to 100, or say brighter or dimmer.");
    }
    let target = level;
    if (change !== undefined) {
      const current = await ctx.display.brightness();
      if (current === undefined) return failed(NOT_SUPPORTED);
      target = Math.min(100, Math.max(0, current + (change === "up" ? STEP : -STEP)));
    }
    if (target === undefined) return failed(NOT_SUPPORTED);
    if (!(await ctx.display.setBrightness(target))) return failed(NOT_SUPPORTED);
    return done(`Brightness set to ${String(target)}%.`);
  },
});
