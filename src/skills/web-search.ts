import { oneOf, optional, params, str } from "./schema";
import { defineSkill, done } from "./skill";

export const SEARCH_SITES = [
  "google",
  "youtube",
  "bing",
  "duckduckgo",
  "github",
  "wikipedia",
] as const;
export type SearchSite = (typeof SEARCH_SITES)[number];

const SITES: Record<SearchSite, { name: string; url: string }> = {
  google: { name: "Google", url: "https://www.google.com/search?q=" },
  youtube: { name: "YouTube", url: "https://www.youtube.com/results?search_query=" },
  bing: { name: "Bing", url: "https://www.bing.com/search?q=" },
  duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
  github: { name: "GitHub", url: "https://github.com/search?q=" },
  wikipedia: { name: "Wikipedia", url: "https://en.wikipedia.org/w/index.php?search=" },
};

// A fixed address per site; the query is always escaped, so it can never change the address.
export const searchUrl = (site: SearchSite, query: string): string =>
  SITES[site].url + encodeURIComponent(query);

export const webSearch = defineSkill({
  name: "web-search",
  group: "links-search",
  description:
    "Search the web for something, on Google or a named site (YouTube, Bing, DuckDuckGo, GitHub, Wikipedia).",
  examples: ["Search YouTube for lo-fi", "Google the weather", "Search GitHub for electron"],
  params: params({ query: str({ min: 1, max: 200 }), site: optional(oneOf(SEARCH_SITES)) }),
  run: async ({ query, site = "google" }, ctx) => {
    await ctx.links.open(searchUrl(site, query));
    return done(`Searched ${SITES[site].name} for ${query}.`);
  },
});
