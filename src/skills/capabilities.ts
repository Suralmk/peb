import type { Editor, NamedFolder, WorkMode } from "../shared/memory";

// What skills may ask of the computer. The main process provides real implementations
// (src/main/capabilities/); tests provide fakes. Skills never touch the OS any other way.

// How a spoken name matched: exactly one thing, several (ask which), or nothing.
export type NameMatch<T> =
  { kind: "one"; item: T } | { kind: "many"; names: readonly string[] } | { kind: "none" };

export type AppEntry = { name: string; appId: string };

export type FolderLookup =
  | NameMatch<NamedFolder>
  // Found, but outside the folders Peb may open, or gone from disk.
  | { kind: "not-allowed"; name: string }
  | { kind: "missing"; name: string };

export type EditorId = Exclude<Editor, "none">;

export type FileEntry = { name: string; path: string };

export const MEDIA_ACTIONS = ["play-pause", "next", "previous", "stop"] as const;
export type MediaAction = (typeof MEDIA_ACTIONS)[number];

export const WINDOW_ACTIONS = [
  "minimize",
  "maximize",
  "restore",
  "snap-left",
  "snap-right",
  "show-desktop",
] as const;
export type WindowAction = (typeof WINDOW_ACTIONS)[number];

export type TimerInfo = { label: string; endsAt: number };

export type Capabilities = {
  apps: {
    find: (name: string) => Promise<NameMatch<AppEntry> | { kind: "unavailable" }>;
    launch: (app: AppEntry) => Promise<void>;
  };
  folders: {
    find: (name: string) => Promise<FolderLookup>;
    open: (folder: NamedFolder) => Promise<void>;
  };
  editors: {
    // The user's chosen editor from Memory.
    preferred: () => Editor;
    // Starts the editor on a folder. Returns false when the editor is not installed.
    open: (editor: EditorId, folder: NamedFolder) => Promise<boolean>;
  };
  links: {
    // Only http(s) URLs reach this; skills check first.
    open: (url: string) => Promise<void>;
  };
  // Fixed keys only: volume and media keys (phase 8).
  keys: {
    volume: (direction: "up" | "down", steps: number) => Promise<void>;
    mute: () => Promise<void>;
    media: (action: MediaAction) => Promise<void>;
  };
  windows: {
    // Acts on the window in front. False when there is none to act on.
    arrange: (action: WindowAction) => Promise<boolean>;
  };
  session: {
    lock: () => Promise<void>;
  };
  files: {
    // Searches the user's folders by file name.
    find: (name: string) => Promise<NameMatch<FileEntry> | { kind: "unavailable" }>;
    // Shows the file selected in its folder. Never opens or runs it.
    show: (file: FileEntry) => Promise<void>;
  };
  timers: {
    start: (minutes: number, label: string) => Promise<TimerInfo>;
    // How many were running.
    cancelAll: () => Promise<number>;
  };
  modes: {
    // Work modes saved in Memory.
    find: (name: string) => NameMatch<WorkMode>;
  };
  // Things the user asks Peb to remember, kept in Memory (v0.3.0).
  notes: {
    add: (text: string) => Promise<NoteAdded>;
  };
};

export type NoteAdded = "saved" | "known" | "full" | "failed";
