import { whichOne } from "./messages";
import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";

export const findFile = defineSkill({
  name: "find-file",
  group: "find-files",
  description:
    "Find a file in the user's folders by (part of) its name and show it selected in its folder.",
  examples: ["Find my CV", "Where is the invoice from March", "Find budget.xlsx"],
  params: params({ name: str({ min: 1, max: 100 }) }),
  run: async ({ name }, ctx) => {
    const match = await ctx.files.find(name);
    switch (match.kind) {
      case "one":
        await ctx.files.show(match.item);
        return done(`Found ${match.item.name}. It's selected in its folder.`);
      case "many":
        return failed(whichOne(match.names));
      case "none":
        return failed(`I couldn't find a file called ${name} in your folders.`);
      case "unavailable":
        return failed("I couldn't search your files right now.");
    }
  },
});
