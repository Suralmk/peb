import type { ActivityEntry } from "../shared/activity";
import { fail, ok, type Result } from "../shared/result";
import { bool, list, shape, text } from "../shared/validate";
import { createJsonStore } from "./store/json-store";

export const MAX_ACTIVITY = 50;

const check = list(shape({ at: text(1, 40), message: text(1, 300), ok: bool }), MAX_ACTIVITY);
const validate = (value: unknown): Result<ActivityEntry[]> => {
  const error = check(value, "activity");
  return error === undefined ? ok(value as ActivityEntry[]) : fail(error);
};

// The local action log (agent design §4.7). Stays on this computer; feeds Recent on Home.
export function createActivityLog(file: string): {
  add: (entry: ActivityEntry) => void;
  recent: (count: number) => ActivityEntry[];
} {
  const store = createJsonStore<ActivityEntry[]>(file, [], validate);
  return {
    add: (entry) => {
      const next = [...store.get(), { ...entry, message: entry.message.slice(0, 300) }].slice(
        -MAX_ACTIVITY,
      );
      const saved = store.set(next);
      if (!saved.ok) console.error("Peb could not save its activity log");
    },
    recent: (count) => store.get().slice(-count).reverse(),
  };
}
