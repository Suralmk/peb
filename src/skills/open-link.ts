import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";
import { MAX_URL_LENGTH, toWebUrl } from "./web-url";

export const openLink = defineSkill({
  name: "open-link",
  group: "links-search",
  description: "Open a web page (http or https link) in the default browser.",
  examples: ["Open github.com", "Go to youtube.com"],
  params: params({ url: str({ min: 1, max: MAX_URL_LENGTH }) }),
  run: async ({ url }, ctx) => {
    const web = toWebUrl(url);
    if (!web.ok) return failed(web.error);
    await ctx.links.open(web.value);
    return done(`Opened ${new URL(web.value).hostname}.`);
  },
});
