import type { OrbBridge } from "../shared/bridge";

// The orb window's bridge, exposed by src/preload/orb.ts.
export const peb = (window as unknown as { peb: OrbBridge }).peb;
