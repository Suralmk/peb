import { ipcMain } from "electron";
import { APP_BRIDGE_METHODS, appChannel, type AppBridge } from "../shared/bridge";
import type { AppHandlers } from "./app-ipc";
import type { AppWindowController } from "./app-window";

// Compile-time check: the handlers answer every bridge method with compatible types.
type Promised<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => infer R
    ? (...args: A) => Promise<Awaited<R>>
    : never;
};
type Covers = Promised<AppHandlers> extends AppBridge ? true : never;
export const HANDLERS_COVER_BRIDGE: Covers = true;

// Answers the main window's requests. Requests from any other sender are refused.
export function registerAppIpc(handlers: AppHandlers, appWindow: AppWindowController): void {
  for (const method of APP_BRIDGE_METHODS) {
    ipcMain.handle(appChannel(method), (event, ...args: unknown[]) => {
      if (!appWindow.isSender(event.sender)) throw new Error("not allowed");
      // Arguments stay `unknown`; every handler validates its own.
      const handler: (...a: unknown[]) => unknown = handlers[method];
      return handler(...args);
    });
  }
}
