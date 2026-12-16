// The orb's states. `speaking` (v0.3.0) is Peb saying an answer that isn't a finished task: the
// orb stays awake, eyes open, and its ribbons move with the voice. A task done says its line
// under the check (`done`) instead.
export const ORB_STATES = ["idle", "listening", "working", "speaking", "done"] as const;

export type OrbState = (typeof ORB_STATES)[number];

export function isOrbState(value: unknown): value is OrbState {
  return typeof value === "string" && (ORB_STATES as readonly string[]).includes(value);
}
