import { contextBridge, ipcRenderer } from "electron";
import { APP_BRIDGE_METHODS, appChannel, type AppBridge } from "../shared/bridge";

// The main window's bridge: each method is one request to the main process, which checks
// every argument before acting.
const bridge = Object.fromEntries(
  APP_BRIDGE_METHODS.map((method) => [
    method,
    (...args: unknown[]) => ipcRenderer.invoke(appChannel(method), ...args),
  ]),
) as AppBridge;

contextBridge.exposeInMainWorld("peb", bridge);
