import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { createAppWindowOptions, isAllowedNavigation, resolveRendererUrl } from "./window-options";

function createAppWindow(): void {
  const window = new BrowserWindow(
    createAppWindowOptions(join(import.meta.dirname, "../preload/index.cjs")),
  );
  const devServerUrl = resolveRendererUrl(app.isPackaged, process.env["ELECTRON_RENDERER_URL"]);

  window.once("ready-to-show", () => {
    window.show();
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!isAllowedNavigation(url, devServerUrl)) event.preventDefault();
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  if (devServerUrl !== undefined) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(join(import.meta.dirname, "../renderer/index.html"));
  }
}

void app.whenReady().then(() => {
  createAppWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createAppWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
