import { whichOne } from "./messages";
import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";

// Asks an open app's windows to close, the same as clicking ✕: the app can still ask to save,
// and apps that keep running in the tray do so. Peb never force-quits.
export const closeApp = defineSkill({
  name: "close-app",
  group: "open-apps",
  description: "Close an app that is open on this computer, by its name, the same as clicking ✕.",
  examples: ["Close Telegram", "Quit Spotify", "Close Chrome"],
  params: params({ app: str({ min: 1, max: 80 }) }),
  run: async ({ app }, ctx) => {
    const match = await ctx.running.find(app);
    switch (match.kind) {
      case "one": {
        const { name } = match.item;
        const result = await ctx.running.close(match.item);
        if (result.stillOpen === 0) return done(`Closed ${name}.`);
        if (result.closed > 0) {
          return done(`Closed some of ${name}'s windows. One may be asking you something.`);
        }
        return failed(`${name} is still open. It may be asking you something.`);
      }
      case "many":
        return failed(whichOne(match.names));
      case "none":
        return failed(`${app} isn't open.`);
      case "unavailable":
        return failed("I couldn't see your open apps right now.");
    }
  },
});
