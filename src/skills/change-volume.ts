import { oneOf, params } from "./schema";
import { defineSkill, done } from "./skill";

// 5 key presses = 10 %.
const STEPS = 5;

export const changeVolume = defineSkill({
  name: "change-volume",
  group: "system-controls",
  description: "Turn the sound up or down a bit, or mute and unmute it (mute switches it).",
  examples: ["Turn it up", "Volume down", "Mute", "Unmute the sound"],
  params: params({ direction: oneOf(["up", "down", "mute"] as const) }),
  run: async ({ direction }, ctx) => {
    if (direction === "mute") {
      await ctx.keys.mute();
      return done("Switched the sound off or back on.");
    }
    await ctx.keys.volume(direction, STEPS);
    return done(direction === "up" ? "Turned it up." : "Turned it down.");
  },
});
