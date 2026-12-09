import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";
import { whichOne } from "./messages";

export const openApp = defineSkill({
  name: "open-app",
  group: "open-apps",
  description: "Open an app installed on this computer, by its name.",
  examples: ["Open Spotify", "Start Notepad", "Launch Chrome"],
  params: params({ app: str({ min: 1, max: 80 }) }),
  run: async ({ app }, ctx) => {
    const match = await ctx.apps.find(app);
    switch (match.kind) {
      case "one":
        await ctx.apps.launch(match.item);
        return done(`Opened ${match.item.name}.`);
      case "many":
        return failed(whichOne(match.names));
      case "none":
        return failed(`I couldn't find an app called ${app}.`);
      case "unavailable":
        return failed("I couldn't list your apps right now.");
    }
  },
});
