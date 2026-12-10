import { int, optional, params, str } from "./schema";
import { defineSkill, done } from "./skill";

const minutesText = (minutes: number): string =>
  minutes === 1 ? "1 minute" : `${String(minutes)} minutes`;

export const setTimer = defineSkill({
  name: "set-timer",
  group: "timers",
  description:
    "Start a timer or reminder that ends after a number of minutes (1 to 1440), with an optional short label of what to remember.",
  examples: [
    "Set a timer for 10 minutes",
    "Remind me in 20 minutes to call mum",
    "Timer 5 minutes",
  ],
  params: params({
    minutes: int({ min: 1, max: 1440 }),
    label: optional(str({ min: 1, max: 60 })),
  }),
  run: async ({ minutes, label }, ctx) => {
    await ctx.timers.start(minutes, label ?? "");
    return done(
      label === undefined
        ? `Timer set for ${minutesText(minutes)}.`
        : `I'll remind you to ${label} in ${minutesText(minutes)}.`,
    );
  },
});
