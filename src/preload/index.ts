import { contextBridge } from "electron";

// The typed bridge between the main process and the windows. Empty until phase 2.
contextBridge.exposeInMainWorld("peb", {});
