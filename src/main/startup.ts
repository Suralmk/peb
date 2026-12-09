import type { LocalState } from "./local-state";

export type StartWithWindowsOptions = {
  isPackaged: boolean;
  state: LocalState;
  setLoginItem: (openAtLogin: boolean) => void;
};

// Turns start with Windows on once, on the first start of an installed Peb. After that the
// user's choice (Settings, phase 3) is never overridden. Development builds never register.
export function initStartWithWindows(o: StartWithWindowsOptions): LocalState {
  if (!o.isPackaged || o.state.startupInitialised) return o.state;
  o.setLoginItem(true);
  return { ...o.state, startupInitialised: true };
}
