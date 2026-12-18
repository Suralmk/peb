import { SETTINGS_PAGE_IDS, SETTINGS_PAGES } from "./capabilities";
import { oneOf, optional, params } from "./schema";
import { defineSkill, done } from "./skill";

// Opens one page from a fixed list of Windows Settings pages.
export const openSettings = defineSkill({
  name: "open-settings",
  group: "system-controls",
  description:
    "Open Windows Settings, or one of its pages: Bluetooth, Wi-Fi, display, sound, Windows Update and more.",
  examples: ["Open Bluetooth settings", "Open Wi-Fi settings", "Open Windows Update"],
  params: params({ page: optional(oneOf(SETTINGS_PAGE_IDS)) }),
  run: async ({ page }, ctx) => {
    const chosen = page ?? "home";
    await ctx.systemSettings.open(chosen);
    return done(`Opened ${SETTINGS_PAGES[chosen]}.`);
  },
});
