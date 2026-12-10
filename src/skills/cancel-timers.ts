import { params } from "./schema";
import { defineSkill, done } from "./skill";

export const cancelTimers = defineSkill({
  name: "cancel-timers",
  group: "timers",
  description: "Cancel every running timer and reminder.",
  examples: ["Cancel my timers", "Stop the timer", "Forget the reminder"],
  params: params({}),
  run: async (_params, ctx) => {
    const count = await ctx.timers.cancelAll();
    if (count === 0) return done("You have no timers running.");
    return done(count === 1 ? "Cancelled your timer." : `Cancelled ${String(count)} timers.`);
  },
});
