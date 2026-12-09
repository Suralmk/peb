import { BrowserWindow } from "electron";
import { devServerUrl, loadRendererPage, preloadPath } from "./renderer-page";
import { createAppWindowOptions, isAllowedNavigation } from "./window-options";

let appWindow: BrowserWindow | undefined;

// Opens the main window, or brings it forward if it is already open.
export function showAppWindow(): void {
  if (appWindow !== undefined && !appWindow.isDestroyed()) {
    if (appWindow.isMinimized()) appWindow.restore();
    appWindow.show();
    appWindow.focus();
    return;
  }

  const window = new BrowserWindow(createAppWindowOptions(preloadPath("app")));
  appWindow = window;
  const dev = devServerUrl();

  window.once("ready-to-show", () => {
    window.show();
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!isAllowedNavigation(url, dev)) event.preventDefault();
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.on("closed", () => {
    appWindow = undefined;
  });

  loadRendererPage(window, "app");
}
