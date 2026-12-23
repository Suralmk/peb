import { BrowserWindow, type WebContents } from "electron";
import { devServerUrl, loadRendererPage, preloadPath } from "./renderer-page";
import { createAppWindowOptions, isAllowedNavigation } from "./window-options";

export type AppWindowController = {
  show: () => void;
  close: () => void;
  isSender: (sender: WebContents) => boolean;
  window: () => BrowserWindow | undefined;
  // Tells the open window something; nothing happens while it is closed.
  send: (channel: string, value: unknown) => void;
};

// The main window. `onOpenChange` reports whether it is on screen (shown and not minimised), so
// the desktop orb can step aside while it is: one Peb on screen.
export function createAppWindowController(
  onOpenChange: (open: boolean) => void,
): AppWindowController {
  let appWindow: BrowserWindow | undefined;
  const live = (): BrowserWindow | undefined =>
    appWindow !== undefined && !appWindow.isDestroyed() ? appWindow : undefined;

  function show(): void {
    const existing = live();
    if (existing !== undefined) {
      if (existing.isMinimized()) existing.restore();
      existing.show();
      existing.focus();
      return;
    }

    const window = new BrowserWindow(createAppWindowOptions(preloadPath("app")));
    appWindow = window;
    const dev = devServerUrl();

    window.once("ready-to-show", () => {
      window.show();
    });
    window.on("show", () => {
      onOpenChange(true);
    });
    window.on("restore", () => {
      onOpenChange(true);
    });
    window.on("minimize", () => {
      onOpenChange(false);
    });
    window.on("hide", () => {
      onOpenChange(false);
    });
    window.on("closed", () => {
      appWindow = undefined;
      onOpenChange(false);
    });
    window.webContents.on("will-navigate", (event, url) => {
      if (!isAllowedNavigation(url, dev)) event.preventDefault();
    });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

    loadRendererPage(window, "app");
  }

  return {
    show,
    close: () => {
      live()?.close();
    },
    isSender: (sender) => live()?.webContents === sender,
    window: live,
    send: (channel, value) => {
      live()?.webContents.send(channel, value);
    },
  };
}
