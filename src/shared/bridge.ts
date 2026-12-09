import type { OrbState } from "./orb";
import type { OrbLook } from "./settings";

// What each window can reach through its preload, as `window.peb`.
export type OrbBridge = {
  orb: {
    onState: (callback: (state: OrbState) => void) => void;
    onVisible: (callback: (visible: boolean) => void) => void;
    onLook: (callback: (look: OrbLook) => void) => void;
    setInteractive: (interactive: boolean) => void;
    click: () => void;
  };
};

export type AppBridge = Record<string, never>;
