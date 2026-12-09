import type { BrowserWindowConstructorOptions } from "electron";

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
