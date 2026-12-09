// QUERY_USER_NOTIFICATION_STATE values that mean a full-screen app is in front:
// 2 QUNS_BUSY, 3 QUNS_RUNNING_D3D_FULL_SCREEN, 4 QUNS_PRESENTATION_MODE.
const HIDE_STATES = new Set([2, 3, 4]);

export const FULLSCREEN_POLL_MS = 1000;

export function shouldHideForNotificationState(state: number): boolean {
  return HIDE_STATES.has(state);
}

type Timers = { setInterval: typeof setInterval; clearInterval: typeof clearInterval };

export function createFullscreenWatcher(
  query: () => number,
  onChange: (hidden: boolean) => void,
  intervalMs: number = FULLSCREEN_POLL_MS,
  timers: Timers = { setInterval, clearInterval },
): { dispose: () => void } {
  let hidden = false;
  const tick = (): void => {
    let next: boolean;
    try {
      next = shouldHideForNotificationState(query());
    } catch {
      next = false; // If Windows cannot answer, keep the orb visible.
    }
    if (next !== hidden) {
      hidden = next;
      onChange(hidden);
    }
  };
  const handle = timers.setInterval(tick, intervalMs);
  return {
    dispose: () => {
      timers.clearInterval(handle);
    },
  };
}
