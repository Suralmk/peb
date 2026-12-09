import { join } from "node:path";
import { app } from "electron";
import { showAppWindow } from "./app-window";
import { readLocalState, writeLocalState } from "./local-state";
import { createOrbStateController } from "./orb-state";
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
  if (next !== saved) writeLocalState(stateFile, next);

  const tray: { current?: PebTray } = {};
  const orbWindow = createOrbWindow({ initialState: "idle", onClick: showAppWindow });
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
    orbWindow.setVisible(!hidden);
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
  void app.whenReady().then(start);
}
