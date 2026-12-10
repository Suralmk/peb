import { int, params } from "./schema";
import { defineSkill, done } from "./skill";

// Windows moves the volume 2 % per key press. Without Core Audio (v1), setting a level means
// going all the way down, then up the right number of steps.
const FULL_RANGE_STEPS = 50;

export const setVolume = defineSkill({
  name: "set-volume",
  group: "system-controls",
  description: "Set the computer's sound volume to a level from 0 to 100.",
  examples: ["Volume to 30", "Set the volume to 50", "Turn the sound to 10 percent"],
  params: params({ level: int({ min: 0, max: 100 }) }),
  run: async ({ level }, ctx) => {
    await ctx.keys.volume("down", FULL_RANGE_STEPS);
    const up = Math.round(level / 2);
    if (up > 0) await ctx.keys.volume("up", up);
    return done(`Volume set to ${String(level)}.`);
  },
});
