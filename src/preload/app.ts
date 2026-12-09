import { contextBridge } from "electron";
import type { AppBridge } from "../shared/bridge";

// The main window's bridge. Empty until the screens need it (phase 3).
const bridge: AppBridge = {};
contextBridge.exposeInMainWorld("peb", bridge);
