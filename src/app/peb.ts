import type { AppBridge } from "../shared/bridge";

// The main window's bridge, exposed by src/preload/app.ts.
export const peb = (window as unknown as { peb: AppBridge }).peb;
