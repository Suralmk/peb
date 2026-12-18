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

// An app with at least one window open (v0.3.1). `id` is Peb's own key for it, never a handle or
// a path the model gives.
export type OpenApp = { name: string; id: string };

export type CloseResult = { closed: number; stillOpen: number };

export type BatteryStatus =
  | { kind: "none" }
  | { kind: "unknown" }
  | { kind: "battery"; percent: number; pluggedIn: boolean; minutesLeft?: number };

// Windows Settings pages Peb may open. The real ms-settings addresses live in
// src/main/capabilities/settings-pages.ts; the model only picks one of these names.
export const SETTINGS_PAGES = {
  home: "Settings",
  bluetooth: "Bluetooth settings",
  wifi: "Wi-Fi settings",
  network: "Network settings",
  vpn: "VPN settings",
  display: "Display settings",
  "night-light": "Night light settings",
  sound: "Sound settings",
  notifications: "Notification settings",
  power: "Power settings",
  storage: "Storage settings",
  apps: "Installed apps",
  "default-apps": "Default apps",
  background: "Background settings",
  themes: "Theme settings",
  mouse: "Mouse settings",
  keyboard: "Typing settings",
  "date-time": "Date and time settings",
  language: "Language settings",
  accounts: "Account settings",
  privacy: "Privacy settings",
  microphone: "Microphone privacy settings",
  camera: "Camera privacy settings",
  printers: "Printer settings",
  "windows-update": "Windows Update",
} as const;
export type SettingsPage = keyof typeof SETTINGS_PAGES;
export const SETTINGS_PAGE_IDS = Object.keys(SETTINGS_PAGES) as SettingsPage[];

export type ScreenshotSaved = { files: number; folder: string };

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
  // Apps with open windows (v0.3.1): close asks politely, like clicking ✕, never force-quits.
  running: {
    find: (name: string) => Promise<NameMatch<OpenApp> | { kind: "unavailable" }>;
    close: (app: OpenApp) => Promise<CloseResult>;
    // Brings the app's front-most window forward. False when it could not.
    focus: (app: OpenApp) => Promise<boolean>;
  };
  clock: {
    now: () => Date;
    // True when this computer shows the time as 3:40 PM rather than 15:40.
    hour12: () => boolean;
  };
  power: {
    battery: () => Promise<BatteryStatus>;
  };
  systemSettings: {
    open: (page: SettingsPage) => Promise<void>;
  };
  screen: {
    // Saves the screen to Pictures\Screenshots. Undefined when nothing could be captured.
    capture: () => Promise<ScreenshotSaved | undefined>;
  };
  display: {
    // Undefined when this screen's brightness can't be read (most desktop monitors).
    brightness: () => Promise<number | undefined>;
    setBrightness: (level: number) => Promise<boolean>;
  };
};

export type NoteAdded = "saved" | "known" | "full" | "failed";
