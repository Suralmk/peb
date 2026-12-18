import { params } from "./schema";
import { defineSkill, done, failed } from "./skill";

const LOW = 15;

function timeLeft(minutes: number): string {
  if (minutes < 60) return `about ${String(minutes)} minutes`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const h = `${String(hours)} hour${hours === 1 ? "" : "s"}`;
  return rest < 5 ? `about ${h}` : `${h} ${String(rest)} minutes`;
}

export const batteryStatus = defineSkill({
  name: "battery-status",
  group: "system-controls",
  description: "Say how much battery is left and whether it is charging.",
  examples: ["How's my battery?", "Battery level", "Am I charging?"],
  params: params({}),
  run: async (_params, ctx) => {
    const status = await ctx.power.battery();
    switch (status.kind) {
      case "none":
        return done("This computer doesn't have a battery.");
      case "unknown":
        return failed("I couldn't read the battery right now.");
      case "battery": {
        const { percent, pluggedIn, minutesLeft } = status;
        if (pluggedIn) {
          return done(
            percent >= 100
              ? "Your battery is full."
              : `Your battery is at ${String(percent)}% and charging.`,
          );
        }
        const left = minutesLeft === undefined ? "" : `, ${timeLeft(minutesLeft)} left`;
        const low = percent <= LOW ? " You may want to plug in." : "";
        return done(`Your battery is at ${String(percent)}%${left}.${low}`);
      }
    }
  },
});
