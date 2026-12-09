import type { OrbBridge } from "../shared/bridge";

declare global {
  interface Window {
    peb: OrbBridge;
  }
}
