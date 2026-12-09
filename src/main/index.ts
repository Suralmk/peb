import { join } from "node:path";
import { app } from "electron";
import { showAppWindow } from "./app-window";
import { readLocalState, saveLocalStateSafely } from "./local-state";
import { createOrbPresence } from "./orb-presence";
import { createOrbStateController } from "./orb-state";
import { DEFAULT_SETTINGS } from "../shared/settings";
import { createOrbWindow } from "./orb-window";
import { queryUserNotificationState } from "./os/fullscreen";
import { createFullscreenWatcher } from "./os/fullscreen-rule";
import { initStartWithWindows } from "./startup";
import { createTray, type PebTray } from "./tray";

function start(): void {
  const stateFile = join(app.getPath("userData"), "state.json");
  const saved = readLocalState(stateFile);
  const next = initStartWithWindows({
    isPackaged: app.isPackaged,
    state: saved,
    setLoginItem: (openAtLogin) => {
      app.setLoginItemSettings({ openAtLogin });
    },
  });
  if (next !== saved) {
    saveLocalStateSafely(stateFile, next, (error) => {
      console.error("Peb could not save its state file", error);
    });
  }

  const tray: { current?: PebTray } = {};
  const orbWindow = createOrbWindow({
    initialState: "idle",
    initialLook: DEFAULT_SETTINGS.orb,
    onClick: showAppWindow,
  });
  const presence = createOrbPresence(orbWindow.setVisible);
  const orbState = createOrbStateController((state) => {
    orbWindow.setState(state);
    tray.current?.refresh();
  });

  tray.current = createTray({
    getState: orbState.get,
    onOpen: showAppWindow,
    onQuit: () => {
      app.quit();
    },
    onState: orbState.set,
  });

  const fullscreen = createFullscreenWatcher(queryUserNotificationState, (hidden) => {
    presence.set("fullscreen", hidden);
  });

  app.on("before-quit", () => {
    fullscreen.dispose();
    orbState.dispose();
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", showAppWindow);
  // Peb lives in the tray: closing the main window never quits. Only "Quit Peb" does.
  app.on("window-all-closed", () => undefined);
  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      // Never leave a silent process behind: without the orb and tray there is no way to quit.
      console.error("Peb could not start", error);
      app.exit(1);
    });
}
