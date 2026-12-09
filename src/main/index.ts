import { join } from "node:path";
import { app, dialog, net, safeStorage, shell } from "electron";
import { createActivityLog } from "./activity";
import { createAssistant } from "./assistant";
import { createBrain } from "./brain";
import { createAppHandlers } from "./app-ipc";
import { registerAppIpc } from "./app-ipc-register";
import { createAppWindowController } from "./app-window";
import { createCapabilities, KNOWN_FOLDERS } from "./capabilities";
import { readLocalState, saveLocalStateSafely } from "./local-state";
import { createOrbPresence } from "./orb-presence";
import { createOrbStateController } from "./orb-state";
import { createOrbWindow } from "./orb-window";
import { queryUserNotificationState } from "./os/fullscreen";
import { createFullscreenWatcher } from "./os/fullscreen-rule";
import { createSkillRunner } from "./skill-runner";
import { initStartWithWindows } from "./startup";
import { createJsonStore } from "./store/json-store";
import { createKeyStore } from "./store/key-store";
import { createTray, type PebTray } from "./tray";
import { DEFAULT_MEMORY, validateMemory } from "../shared/memory";
import type { OrbState } from "../shared/orb";
import { DEFAULT_SETTINGS, validateSettings, type OrbLook } from "../shared/settings";
import { runSkill } from "../skills/engine";
import { SKILLS } from "../skills/registry";

const setLoginItem = (openAtLogin: boolean): void => {
  app.setLoginItemSettings({ openAtLogin });
};

function start(): void {
  const userData = app.getPath("userData");
  const stateFile = join(userData, "state.json");
  const saved = readLocalState(stateFile);
  const next = initStartWithWindows({ isPackaged: app.isPackaged, state: saved, setLoginItem });
  if (next !== saved) {
    saveLocalStateSafely(stateFile, next, (error) => {
      console.error("Peb could not save its state file", error);
    });
  }

  const settings = createJsonStore(
    join(userData, "settings.json"),
    DEFAULT_SETTINGS,
    validateSettings,
  );
  const memory = createJsonStore(join(userData, "memory.json"), DEFAULT_MEMORY, validateMemory);
  const keys = createKeyStore(join(userData, "keys"), safeStorage);

  const tray: { current?: PebTray } = {};
  const appWindow = createAppWindowController((open) => {
    presence.set("app-window", open);
  });
  const orbWindow = createOrbWindow({
    initialState: "idle",
    initialLook: settings.get().orb,
    onClick: appWindow.show,
  });
  const presence = createOrbPresence(orbWindow.setVisible);

  // "When idle: Hide" keeps the orb out of sight while it waits.
  const applyIdleHide = (look: OrbLook, state: OrbState): void => {
    presence.set("idle-hide", look.idle === "hide" && state === "idle");
  };
  const orbState = createOrbStateController((state) => {
    orbWindow.setState(state);
    applyIdleHide(settings.get().orb, state);
    tray.current?.refresh();
  });
  applyIdleHide(settings.get().orb, orbState.get());

  // Skills: the engine runs only registered skills whose group is switched on.
  const capabilities = createCapabilities(memory);
  capabilities.warm();
  const activity = createActivityLog(join(userData, "activity.json"));
  const skills = createSkillRunner({
    run: (request) =>
      runSkill(request, {
        registry: SKILLS,
        isEnabled: (group) => settings.get().skills[group],
        ctx: capabilities,
      }),
    setOrb: orbState.set,
    log: activity.add,
  });

  // Brain: the chosen LLM picks one enabled skill; the phrase matcher steps in without it.
  const brain = createBrain({
    provider: () => settings.get().brain,
    keyFor: (provider) => keys.read(provider),
    skills: () => SKILLS.filter((s) => settings.get().skills[s.group]),
    // Chromium's network stack, so the system proxy settings apply.
    fetch: (input, init) => net.fetch(input instanceof URL ? input.toString() : input, init),
  });
  const assistant = createAssistant({
    brain,
    provider: () => settings.get().brain,
    folderNames: () => [
      ...memory.get().folders.map((f) => f.name),
      ...KNOWN_FOLDERS.map((k) => k.name),
    ],
    run: skills.run,
    setOrb: orbState.set,
  });

  registerAppIpc(
    createAppHandlers({
      settings,
      memory,
      keys,
      isPackaged: app.isPackaged,
      version: app.getVersion(),
      onOrbLook: (look) => {
        orbWindow.setLook(look);
        applyIdleHide(look, orbState.get());
      },
      setLoginItem,
      pickFolder: async () => {
        const parent = appWindow.window();
        const options = { properties: ["openDirectory" as const] };
        const result = await (parent === undefined
          ? dialog.showOpenDialog(options)
          : dialog.showOpenDialog(parent, options));
        return result.canceled ? undefined : result.filePaths[0];
      },
      openExternal: (url) => shell.openExternal(url),
      closeWindow: appWindow.close,
      runRequest: skills.run,
      assistantAsk: assistant.ask,
      recentActivity: activity.recent,
    }),
    appWindow,
  );

  tray.current = createTray({
    getState: orbState.get,
    onOpen: appWindow.show,
    onQuit: () => {
      app.quit();
    },
    onState: orbState.set,
  });

  const fullscreen = createFullscreenWatcher(queryUserNotificationState, (hidden) => {
    presence.set("fullscreen", hidden);
  });

  app.on("second-instance", appWindow.show);
  app.on("before-quit", () => {
    fullscreen.dispose();
    orbState.dispose();
  });

  // Until setup is finished, Peb opens its window by itself.
  if (!settings.get().setup.completed) appWindow.show();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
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
