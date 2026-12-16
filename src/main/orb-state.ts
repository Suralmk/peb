import type { OrbState } from "../shared/orb";

// How long the check stays when Peb doesn't speak.
export const DONE_TO_IDLE_MS = 4000;
// How long the orb stays awake after Peb has finished speaking.
export const AFTER_SPEECH_MS = 2000;

type Timers = { set: typeof setTimeout; clear: typeof clearTimeout };

export type OrbStateController = {
  get: () => OrbState;
  set: (state: OrbState) => void;
  // Peb starts speaking: the check stays up (done), or the orb wakes to `speaking` (after a reply,
  // a failure or a request still being settled). release() starts the short wait back to idle.
  hold: () => void;
  release: () => void;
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
  const idleAfter = (ms: number): void => {
    cancelDoneTimer();
    doneTimer = timers.set(() => {
      doneTimer = undefined;
      set("idle");
    }, ms);
  };

  const set = (state: OrbState): void => {
    cancelDoneTimer();
    current = state;
    onChange(state);
    if (state === "done") idleAfter(DONE_TO_IDLE_MS);
  };

  return {
    get: () => current,
    set,
    hold: () => {
      if (current === "done") cancelDoneTimer();
      else if (current === "idle" || current === "working" || current === "speaking") {
        set("speaking");
      }
    },
    release: () => {
      if (current === "done" || current === "speaking") idleAfter(AFTER_SPEECH_MS);
    },
    dispose: cancelDoneTimer,
  };
}
