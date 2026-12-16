import type { MenuItemConstructorOptions } from "electron";
import { ORB_STATES, type OrbState } from "../shared/orb";

const STATE_LABELS: Record<OrbState, string> = {
  idle: "Idle",
  listening: "Listening",
  working: "Working",
  speaking: "Speaking",
  done: "Done",
};

export type TrayMenuOptions = {
  isDev: boolean;
  current: OrbState;
  onOpen: () => void;
  onQuit: () => void;
  onState: (state: OrbState) => void;
};

export function buildTrayMenuTemplate(o: TrayMenuOptions): MenuItemConstructorOptions[] {
  const stateMenu: MenuItemConstructorOptions = {
    label: "Orb state",
    submenu: ORB_STATES.map((state) => ({
      label: STATE_LABELS[state],
      type: "radio",
      checked: state === o.current,
      click: () => {
        o.onState(state);
      },
    })),
  };

  return [
    { label: "Open Peb", click: o.onOpen },
    ...(o.isDev ? [stateMenu] : []),
    { type: "separator" },
    { label: "Quit Peb", click: o.onQuit },
  ];
}
