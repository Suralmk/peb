import { params } from "./schema";
import { defineSkill, done } from "./skill";

export const lockComputer = defineSkill({
  name: "lock-computer",
  group: "system-controls",
  description: "Lock the computer, like pressing Windows + L.",
  examples: ["Lock my computer", "Lock the screen"],
  params: params({}),
  run: async (_params, ctx) => {
    await ctx.session.lock();
    return done("Locked the computer.");
  },
});
