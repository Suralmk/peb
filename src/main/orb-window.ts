import { BrowserWindow, ipcMain, screen } from "electron";
import { IPC } from "../shared/ipc";
import type { OrbState } from "../shared/orb";
import type { OrbLook } from "../shared/settings";
import { computeOrbBounds } from "./orb-bounds";
import { createHoverTracker, parseHitArea } from "./orb-hover";
import { createOrbVisibility } from "./orb-visibility";
import { loadRendererPage, preloadPath } from "./renderer-page";
import { createOrbWindowOptions } from "./window-options";

export type OrbWindow = {
  setState: (state: OrbState) => void;
  setVisible: (visible: boolean) => void;
  setLook: (look: OrbLook) => void;
};

export function createOrbWindow(o: {
  initialState: OrbState;
  initialLook: OrbLook;
  onClick: () => void;
}): OrbWindow {
  const window = new BrowserWindow(createOrbWindowOptions(preloadPath("orb")));
  let state = o.initialState;
  let look = o.initialLook;
  const hover = createHoverTracker({
    cursor: () => screen.getCursorScreenPoint(),
    windowBounds: () => window.getBounds(),
    setInteractive: (interactive) => {
      if (window.isDestroyed()) return;
      if (interactive) window.setIgnoreMouseEvents(false);
      else passClicksThrough();
    },
    every: (fn, ms) => {
      const timer = setInterval(fn, ms);
      return () => {
        clearInterval(timer);
      };
    },
  });
  window.on("closed", hover.stop);

  const visibility = createOrbVisibility({
    hide: () => {
      if (!window.isDestroyed()) window.hide();
    },
    showInactive: () => {
      if (!window.isDestroyed()) window.showInactive();
    },
    sendVisible: (visible) => {
      if (window.isDestroyed()) return;
      if (!visible) hover.stop();
      window.webContents.send(IPC.orbVisible, visible);
    },
  });

  const place = (): void => {
    if (window.isDestroyed()) return;
    window.setBounds(computeOrbBounds(screen.getPrimaryDisplay().workArea, look.position));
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
  ipcMain.on(IPC.orbHover, (event, value: unknown) => {
    const area = parseHitArea(value);
    if (event.sender !== window.webContents || area === undefined || !visibility.get()) return;
    hover.hover(area);
  });
  ipcMain.on(IPC.orbClick, (event) => {
    if (event.sender !== window.webContents || !visibility.get()) return;
    o.onClick();
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => {
    event.preventDefault();
  });
  window.webContents.on("did-finish-load", () => {
    window.webContents.send(IPC.orbState, state);
    window.webContents.send(IPC.orbVisible, visibility.get());
    window.webContents.send(IPC.orbLook, look);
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
    setVisible: visibility.set,
    setLook: (next) => {
      const moved = next.position !== look.position;
      look = next;
      if (window.isDestroyed()) return;
      if (moved) place();
      window.webContents.send(IPC.orbLook, next);
    },
  };
}
