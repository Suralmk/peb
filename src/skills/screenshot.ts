import { params } from "./schema";
import { defineSkill, done, failed } from "./skill";

export const screenshot = defineSkill({
  name: "screenshot",
  group: "system-controls",
  description: "Take a screenshot of the whole screen and save it in Pictures, Screenshots.",
  examples: ["Take a screenshot", "Screenshot this", "Capture my screen"],
  params: params({}),
  run: async (_params, ctx) => {
    const saved = await ctx.screen.capture();
    if (saved === undefined) return failed("I couldn't take a screenshot.");
    return done(
      saved.files === 1
        ? `Saved a screenshot in ${saved.folder}.`
        : `Saved ${String(saved.files)} screenshots, one for each screen, in ${saved.folder}.`,
    );
  },
});
