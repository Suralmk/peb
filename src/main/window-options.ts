import type { BrowserWindowConstructorOptions } from "electron";
import { ORB_WINDOW_SIZE } from "./orb-bounds";

const NIGHT = "#050816";

export function createAppWindowOptions(preloadPath: string): BrowserWindowConstructorOptions {
  return {
    width: 1280,
    height: 800,
    minWidth: 720,
    minHeight: 600,
    show: false,
    backgroundColor: NIGHT,
    title: "Peb",
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  };
}

export function isAllowedNavigation(url: string, devServerUrl: string | undefined): boolean {
  if (devServerUrl === undefined) return false;
  try {
    return new URL(url).origin === new URL(devServerUrl).origin;
  } catch {
    return false;
  }
}

// A packaged app always loads its own files, so an environment variable cannot point it elsewhere.
export function resolveRendererUrl(
  isPackaged: boolean,
  devServerUrl: string | undefined,
): string | undefined {
  return isPackaged ? undefined : devServerUrl;
}

export function createOrbWindowOptions(preloadPath: string): BrowserWindowConstructorOptions {
  return {
    width: ORB_WINDOW_SIZE.width,
    height: ORB_WINDOW_SIZE.height,
    show: false,
    transparent: true,
    frame: false,
    hasShadow: false,
    backgroundColor: "#00000000",
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    title: "Peb orb",
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      // The done sound plays without a click: this window never takes focus.
      autoplayPolicy: "no-user-gesture-required",
    },
  };
}
