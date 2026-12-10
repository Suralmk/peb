// The orb page tells main when the mouse is over the core. `pointerenter` alone isn't enough:
// when the orb hides with the mouse on it (the main window opening) and comes back later, the
// page still thinks the mouse is inside, so no new `pointerenter` comes and clicks fall through.
// Every pointer move over the core reports too, at most once per `gapMs`.
export const HOVER_REPORT_GAP_MS = 150;

export function createHoverReport(
  report: () => void,
  now: () => number = () => performance.now(),
  gapMs = HOVER_REPORT_GAP_MS,
): { enter: () => void; move: () => void } {
  let last = Number.NEGATIVE_INFINITY;
  const send = (): void => {
    last = now();
    report();
  };
  return {
    enter: send,
    move: () => {
      if (now() - last >= gapMs) send();
    },
  };
}
