import type { Editor, NamedFolder } from "../shared/memory";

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
};
