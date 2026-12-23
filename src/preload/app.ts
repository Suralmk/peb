import { contextBridge, ipcRenderer } from "electron";
import {
  APP_BRIDGE_METHODS,
  APP_VOICE_EVENT,
  appChannel,
  type AppBridge,
  type AppEvents,
} from "../shared/bridge";
import type { VoiceView } from "../shared/voice";

// The main window's bridge: each method is one request to the main process, which checks
// every argument before acting.
const bridge = Object.fromEntries(
  APP_BRIDGE_METHODS.map((method) => [
    method,
    (...args: unknown[]) => ipcRenderer.invoke(appChannel(method), ...args),
  ]),
) as AppBridge;

const events: AppEvents = {
  onVoice: (callback) => {
    const listener = (_event: unknown, view: VoiceView): void => {
      callback(view);
    };
    ipcRenderer.on(APP_VOICE_EVENT, listener);
    return () => {
      ipcRenderer.removeListener(APP_VOICE_EVENT, listener);
    };
  },
};

contextBridge.exposeInMainWorld("peb", { ...bridge, ...events });
