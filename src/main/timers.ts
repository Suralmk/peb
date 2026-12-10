import { readFileSync } from "node:fs";
import { isRecord } from "../shared/validate";
import { writeFileAtomic } from "./store/atomic-write";

// Timers and reminders (phase 8): kept in the main process and saved to timers.json, so a timer
// survives a restart. One that ended while Peb was closed fires as soon as Peb starts.

type Timer = { label: string; endsAt: number };

export const timerMessage = (label: string): string =>
  label === "" ? "Time's up." : `Time to ${label}.`;

const isTimer = (v: unknown): v is Timer =>
  isRecord(v) &&
  typeof v["label"] === "string" &&
  v["label"].length <= 60 &&
  typeof v["endsAt"] === "number" &&
  Number.isFinite(v["endsAt"]);

export function createTimers(o: { file: string; onFire: (label: string) => void }) {
  let running: { timer: Timer; handle: ReturnType<typeof setTimeout> }[] = [];

  const save = (): void => {
    try {
      writeFileAtomic(o.file, JSON.stringify(running.map((r) => r.timer)));
    } catch (error) {
      console.error("Peb could not save its timers", error);
    }
  };

  const schedule = (timer: Timer): void => {
    const handle = setTimeout(
      () => {
        running = running.filter((r) => r.handle !== handle);
        save();
        o.onFire(timer.label);
      },
      Math.max(0, timer.endsAt - Date.now()),
    );
    running.push({ timer, handle });
  };

  const clear = (): void => {
    for (const r of running) clearTimeout(r.handle);
    running = [];
  };

  return {
    load: (): void => {
      clear();
      let saved: unknown;
      try {
        saved = JSON.parse(readFileSync(o.file, "utf8"));
      } catch {
        return; // No file yet, or unreadable: no timers.
      }
      if (Array.isArray(saved) && saved.every(isTimer)) saved.forEach(schedule);
    },
    start: (minutes: number, label: string): Timer => {
      const timer = { label, endsAt: Date.now() + minutes * 60_000 };
      schedule(timer);
      save();
      return timer;
    },
    cancelAll: (): number => {
      const count = running.length;
      clear();
      save();
      return count;
    },
    count: (): number => running.length,
    dispose: clear,
  };
}
