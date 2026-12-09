import { join } from "node:path";
import { app, type BrowserWindow } from "electron";
import { resolveRendererUrl } from "./window-options";

export type RendererPage = "app" | "orb";

export function devServerUrl(): string | undefined {
  return resolveRendererUrl(app.isPackaged, process.env["ELECTRON_RENDERER_URL"]);
}

export function preloadPath(page: RendererPage): string {
  return join(import.meta.dirname, `../preload/${page}.cjs`);
}

export function loadRendererPage(window: BrowserWindow, page: RendererPage): void {
  const dev = devServerUrl();
  const load =
    dev !== undefined
      ? window.loadURL(`${dev}/${page}/index.html`)
      : window.loadFile(join(import.meta.dirname, `../renderer/${page}/index.html`));
  load.catch((error: unknown) => {
    console.error(`Peb could not load the ${page} window`, error);
  });
}
