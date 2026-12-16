// The desktop orb shows only when nothing hides it:
// a full-screen app, the main window being open (one Peb on screen), or "When idle: Hide".
export type OrbHideReason = "fullscreen" | "app-window" | "idle-hide";

export function createOrbPresence(onChange: (visible: boolean) => void): {
  set: (reason: OrbHideReason, active: boolean) => void;
  visible: () => boolean;
  hiddenBy: (reason: OrbHideReason) => boolean;
} {
  const reasons = new Set<OrbHideReason>();
  return {
    set: (reason, active) => {
      const before = reasons.size === 0;
      if (active) reasons.add(reason);
      else reasons.delete(reason);
      const after = reasons.size === 0;
      if (before !== after) onChange(after);
    },
    visible: () => reasons.size === 0,
    hiddenBy: (reason) => reasons.has(reason),
  };
}
