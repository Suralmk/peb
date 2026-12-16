import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { win32 } from "node:path";
import { app, shell } from "electron";
import { MAX_NOTES, type Memory, type NamedFolder } from "../../shared/memory";
import type { Capabilities, TimerInfo } from "../../skills/capabilities";
import { createInput, loadUser32 } from "../os/input";
import type { JsonStore } from "../store/json-store";
import { createAppIndex } from "./app-index";
import { findEditor } from "./editors";
import { createFileFinder } from "./file-finder";
import { createFolderFinder } from "./folders";
import { matchName } from "./match-name";

// The real capabilities: the only code that touches the computer on a skill's behalf. Every
// program is a fixed binary started with an argument array; nothing is ever run through a shell.

export const KNOWN_FOLDERS = [
  { name: "Desktop", key: "desktop" },
  { name: "Documents", key: "documents" },
  { name: "Downloads", key: "downloads" },
  { name: "Music", key: "music" },
  { name: "Pictures", key: "pictures" },
  { name: "Videos", key: "videos" },
] as const;

// Fixed script, no user text in it: every installed app (classic and Store) with its AppID.
const START_APPS_SCRIPT =
  "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; " +
  "Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress";

function loadStartApps(): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", START_APPS_SCRIPT],
      { windowsHide: true, timeout: 20_000, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout) => {
        if (error !== null) reject(new Error("Could not list the apps", { cause: error }));
        else resolve(stdout);
      },
    );
  });
}

// Starts a program and lets it run on its own; Peb does not wait for it.
function startDetached(file: string, args: readonly string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { detached: true, stdio: "ignore", windowsHide: false });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

export const knownFolders = (): NamedFolder[] =>
  KNOWN_FOLDERS.map((k) => ({ name: k.name, path: app.getPath(k.key) }));

export function createCapabilities(
  memory: JsonStore<Memory>,
  timers: {
    start: (minutes: number, label: string) => TimerInfo;
    cancelAll: () => number;
  },
): Capabilities & { warm: () => void } {
  const input = createInput(loadUser32());
  // Find files: the user's known folders plus the folders saved in Memory.
  const files = createFileFinder({
    roots: () => [...knownFolders().map((f) => f.path), ...memory.get().folders.map((f) => f.path)],
  });
  const apps = createAppIndex(loadStartApps);
  const folders = createFolderFinder({
    home: app.getPath("home"),
    saved: () => memory.get().folders,
    known: knownFolders,
  });
  const editorEnv = {
    localAppData:
      process.env["LOCALAPPDATA"] ?? win32.join(app.getPath("home"), "AppData", "Local"),
    programFiles: process.env["ProgramFiles"] ?? "C:/Program Files",
  };

  return {
    warm: apps.warm,
    apps: {
      find: apps.find,
      // The AppID always comes from the index, never from the request.
      launch: (entry) =>
        startDetached("explorer.exe", [`shell:AppsFolder${win32.sep}${entry.appId}`]),
    },
    folders: {
      find: folders.find,
      open: async (folder) => {
        const error = await shell.openPath(folder.path);
        if (error !== "") throw new Error("Could not open the folder");
      },
    },
    editors: {
      preferred: () => memory.get().profile.editor,
      open: async (editor, folder) => {
        const exe = findEditor(editor, editorEnv, existsSync);
        if (exe === undefined) return false;
        await startDetached(exe, [folder.path]);
        return true;
      },
    },
    links: {
      open: (url) => shell.openExternal(url),
    },
    ...input,
    files: {
      find: async (name) => {
        try {
          return await files.find(name);
        } catch {
          return { kind: "unavailable" };
        }
      },
      // Selects the file in Explorer; never opens or runs it.
      show: (file) => {
        shell.showItemInFolder(file.path);
        return Promise.resolve();
      },
    },
    timers: {
      start: (minutes, label) => Promise.resolve(timers.start(minutes, label)),
      cancelAll: () => Promise.resolve(timers.cancelAll()),
    },
    modes: {
      find: (name) => matchName(memory.get().modes, (m) => m.name, name),
    },
    notes: {
      add: (text) => {
        const current = memory.get();
        const key = text.toLowerCase();
        if (current.notes.some((n) => n.text.toLowerCase() === key)) {
          return Promise.resolve("known");
        }
        if (current.notes.length >= MAX_NOTES) return Promise.resolve("full");
        const saved = memory.set({
          ...current,
          notes: [...current.notes, { text, at: new Date().toISOString() }],
        });
        return Promise.resolve(saved.ok ? "saved" : "failed");
      },
    },
  };
}
