import { whichOne } from "./messages";
import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";

export const switchToApp = defineSkill({
  name: "switch-to-app",
  group: "media-windows",
  description: "Bring an app that is already open to the front, by its name.",
  examples: ["Switch to Chrome", "Go back to VS Code", "Show me Telegram"],
  params: params({ app: str({ min: 1, max: 80 }) }),
  run: async ({ app }, ctx) => {
    const match = await ctx.running.find(app);
    switch (match.kind) {
      case "one":
        return (await ctx.running.focus(match.item))
          ? done(`Switched to ${match.item.name}.`)
          : failed(`I couldn't bring ${match.item.name} to the front.`);
      case "many":
        return failed(whichOne(match.names));
      case "none":
        return failed(`${app} isn't open. Want me to open it?`);
      case "unavailable":
        return failed("I couldn't see your open apps right now.");
    }
  },
});
