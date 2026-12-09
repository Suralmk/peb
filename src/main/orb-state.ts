import type { OrbState } from "../shared/orb";

export const DONE_TO_IDLE_MS = 1500;

type Timers = { set: typeof setTimeout; clear: typeof clearTimeout };

export type OrbStateController = {
  get: () => OrbState;
  set: (state: OrbState) => void;
  dispose: () => void;
};

export function createOrbStateController(
  onChange: (state: OrbState) => void,
  timers: Timers = { set: setTimeout, clear: clearTimeout },
): OrbStateController {
  let current: OrbState = "idle";
  let doneTimer: ReturnType<typeof setTimeout> | undefined;

  const cancelDoneTimer = (): void => {
    if (doneTimer !== undefined) timers.clear(doneTimer);
    doneTimer = undefined;
  };

  const set = (state: OrbState): void => {
    cancelDoneTimer();
    current = state;
    onChange(state);
    if (state === "done") {
      doneTimer = timers.set(() => {
        doneTimer = undefined;
        set("idle");
      }, DONE_TO_IDLE_MS);
    }
  };

  return { get: () => current, set, dispose: cancelDoneTimer };
}
