import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";

export const startWorkMode = defineSkill({
  name: "start-work-mode",
  group: "work-modes",
  description:
    "Start one of the user's saved work modes by its name: opens its set of apps and folders.",
  examples: ["Start work mode", "Study mode", "Start my writing setup"],
  params: params({ mode: str({ min: 1, max: 40 }) }),
  run: async ({ mode }, ctx) => {
    const match = ctx.modes.find(mode.replace(/\s+mode$/i, ""));
    if (match.kind === "none") {
      return failed(`I don't have a work mode called ${mode}. You can add one in Memory.`);
    }
    if (match.kind === "many") return failed(`Which one: ${match.names.join(", ")}?`);

    const missed: string[] = [];
    for (const name of match.item.apps) {
      const app = await ctx.apps.find(name);
      if (app.kind === "one") await ctx.apps.launch(app.item);
      else missed.push(name);
    }
    for (const name of match.item.folders) {
      const folder = await ctx.folders.find(name);
      if (folder.kind === "one") await ctx.folders.open(folder.item);
      else missed.push(name);
    }
    const started = `Started ${match.item.name}.`;
    if (missed.length === 0) return done(started);
    if (missed.length === match.item.apps.length + match.item.folders.length) {
      return failed(`I couldn't open anything in ${match.item.name}.`);
    }
    return done(`${started} I couldn't open ${missed.join(", ")}.`);
  },
});
