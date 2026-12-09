// Matches the orb's 350 ms fade in orb.css.
export const ORB_FADE_MS = 350;

type Target = {
  hide: () => void;
  showInactive: () => void;
  sendVisible: (visible: boolean) => void;
};

type Timers = { set: typeof setTimeout; clear: typeof clearTimeout };

// Hiding fades the orb out, then hides the window so it stops drawing over full-screen apps.
// Showing brings the window back without taking focus, then fades the orb in.
export function createOrbVisibility(
  target: Target,
  timers: Timers = { set: setTimeout, clear: clearTimeout },
): { get: () => boolean; set: (visible: boolean) => void } {
  let visible = true;
  let windowHidden = false;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  return {
    get: () => visible,
    set: (next) => {
      if (next === visible) return;
      visible = next;
      if (hideTimer !== undefined) timers.clear(hideTimer);
      hideTimer = undefined;

      if (next) {
        if (windowHidden) {
          windowHidden = false;
          target.showInactive();
        }
        target.sendVisible(true);
        return;
      }

      target.sendVisible(false);
      hideTimer = timers.set(() => {
        hideTimer = undefined;
        windowHidden = true;
        target.hide();
      }, ORB_FADE_MS);
    },
  };
}
