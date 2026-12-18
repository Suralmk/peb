import { oneOf, optional, params } from "./schema";
import { defineSkill, done } from "./skill";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatTime(at: Date, hour12: boolean): string {
  const minutes = String(at.getMinutes()).padStart(2, "0");
  const hours = at.getHours();
  if (!hour12) return `${String(hours).padStart(2, "0")}:${minutes}`;
  const shown = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(shown)}:${minutes} ${hours < 12 ? "AM" : "PM"}`;
}

export function formatDate(at: Date): string {
  const day = DAYS[at.getDay()] ?? "";
  const month = MONTHS[at.getMonth()] ?? "";
  return `${day}, ${month} ${String(at.getDate())}, ${String(at.getFullYear())}`;
}

// Answered on this computer: nothing leaves it.
export const dateTime = defineSkill({
  name: "date-time",
  group: "system-controls",
  description: "Say the time, today's date, or both, from this computer's clock.",
  examples: ["What time is it?", "What's the date?", "What day is it today?"],
  params: params({ part: optional(oneOf(["time", "date"])) }),
  run: ({ part }, ctx) => {
    const now = ctx.clock.now();
    const time = formatTime(now, ctx.clock.hour12());
    const date = formatDate(now);
    const message =
      part === "time"
        ? `It's ${time}.`
        : part === "date"
          ? `It's ${date}.`
          : `It's ${time} on ${date}.`;
    return Promise.resolve(done(message));
  },
});
