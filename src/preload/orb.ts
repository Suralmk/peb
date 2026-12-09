import { contextBridge, ipcRenderer } from "electron";
import type { OrbBridge } from "../shared/bridge";
import { IPC } from "../shared/ipc";
import { isOrbState } from "../shared/orb";
import { isOrbLook } from "../shared/settings";

const bridge: OrbBridge = {
  orb: {
    onState: (callback) => {
      ipcRenderer.on(IPC.orbState, (_event, state: unknown) => {
        if (isOrbState(state)) callback(state);
      });
    },
    onVisible: (callback) => {
      ipcRenderer.on(IPC.orbVisible, (_event, visible: unknown) => {
        if (typeof visible === "boolean") callback(visible);
      });
    },
    onLook: (callback) => {
      ipcRenderer.on(IPC.orbLook, (_event, look: unknown) => {
        if (isOrbLook(look)) callback(look);
      });
    },
    setInteractive: (interactive) => {
      ipcRenderer.send(IPC.orbSetInteractive, interactive);
    },
    click: () => {
      ipcRenderer.send(IPC.orbClick);
    },
  },
};

contextBridge.exposeInMainWorld("peb", bridge);
