import { BrowserWindow, ipcMain, screen } from "electron";
import { IPC } from "../shared/ipc";
import type { OrbState } from "../shared/orb";
import { computeOrbBounds } from "./orb-bounds";
import { loadRendererPage, preloadPath } from "./renderer-page";
import { createOrbWindowOptions } from "./window-options";

export type OrbWindow = {
  setState: (state: OrbState) => void;
  setVisible: (visible: boolean) => void;
};

export function createOrbWindow(o: { initialState: OrbState; onClick: () => void }): OrbWindow {
  const window = new BrowserWindow(createOrbWindowOptions(preloadPath("orb")));
  let state = o.initialState;
  let visible = true;

  const place = (): void => {
    window.setBounds(computeOrbBounds(screen.getPrimaryDisplay().workArea));
  };
  const passClicksThrough = (): void => {
    window.setIgnoreMouseEvents(true, { forward: true });
  };

  place();
  passClicksThrough();
  screen.on("display-metrics-changed", place);
  screen.on("display-added", place);
  screen.on("display-removed", place);

  // Only messages from this window's own page are accepted, and only with valid values.
  ipcMain.on(IPC.orbSetInteractive, (event, interactive: unknown) => {
    if (event.sender !== window.webContents || typeof interactive !== "boolean") return;
    if (interactive && visible) window.setIgnoreMouseEvents(false);
    else passClicksThrough();
  });
  ipcMain.on(IPC.orbClick, (event) => {
    if (event.sender !== window.webContents || !visible) return;
    o.onClick();
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => {
    event.preventDefault();
  });
  window.webContents.on("did-finish-load", () => {
    window.webContents.send(IPC.orbState, state);
    window.webContents.send(IPC.orbVisible, visible);
  });
  window.once("ready-to-show", () => {
    window.showInactive();
  });

  loadRendererPage(window, "orb");

  return {
    setState: (next) => {
      state = next;
      if (!window.isDestroyed()) window.webContents.send(IPC.orbState, next);
    },
    setVisible: (next) => {
      visible = next;
      if (window.isDestroyed()) return;
      if (!next) passClicksThrough();
      window.webContents.send(IPC.orbVisible, next);
    },
  };
}
