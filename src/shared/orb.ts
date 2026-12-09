export const ORB_STATES = ["idle", "listening", "working", "done"] as const;

export type OrbState = (typeof ORB_STATES)[number];

export function isOrbState(value: unknown): value is OrbState {
  return typeof value === "string" && (ORB_STATES as readonly string[]).includes(value);
}
