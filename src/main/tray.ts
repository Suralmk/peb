import { join } from "node:path";
import { app, Menu, Tray } from "electron";
import type { OrbState } from "../shared/orb";
import { buildTrayMenuTemplate } from "./tray-menu";

export type PebTray = { refresh: () => void };

export function createTray(o: {
  getState: () => OrbState;
  onOpen: () => void;
  onQuit: () => void;
  onState: (state: OrbState) => void;
}): PebTray {
  const tray = new Tray(join(app.getAppPath(), "assets/icons/Peb.ico"));
  tray.setToolTip("Peb");
  tray.on("click", o.onOpen);

  const refresh = (): void => {
    tray.setContextMenu(
      Menu.buildFromTemplate(
        buildTrayMenuTemplate({
          isDev: !app.isPackaged,
          current: o.getState(),
          onOpen: o.onOpen,
          onQuit: o.onQuit,
          onState: o.onState,
        }),
      ),
    );
  };
  refresh();
  return { refresh };
}
