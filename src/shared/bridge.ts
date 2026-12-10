import type { ActivityEntry } from "./activity";
import type { LinkId } from "./links";
import type { Memory, NamedFolder } from "./memory";
import type { OrbState } from "./orb";
import type { Result } from "./result";
import type { KeyProvider, OrbLook, Settings } from "./settings";
import type { Pill } from "./voice";

export type CaptureCommand = "start" | "stop";
export type CaptureProblem = "no-speech" | "mic";
export const isCaptureCommand = (v: unknown): v is CaptureCommand => v === "start" || v === "stop";
export const isCaptureProblem = (v: unknown): v is CaptureProblem =>
  v === "no-speech" || v === "mic";

// What each window can reach through its preload, as `window.peb`.
export type OrbBridge = {
  orb: {
    onState: (callback: (state: OrbState) => void) => void;
    onVisible: (callback: (visible: boolean) => void) => void;
    onLook: (callback: (look: OrbLook) => void) => void;
    // The mouse reached the core; `area` is the core's box in the window (CSS px).
    hover: (area: { x: number; y: number; width: number; height: number }) => void;
    click: () => void;
    // Voice: what the pill shows (null hides it), when to open and close the microphone, and
    // which done sound to play.
    onPill: (callback: (pill: Pill | null) => void) => void;
    onCapture: (callback: (command: CaptureCommand) => void) => void;
    onSound: (callback: (sound: Settings["doneSound"]) => void) => void;
    // The recorded sentence: 16 kHz mono 16-bit samples.
    audio: (samples: ArrayBuffer) => void;
    problem: (problem: CaptureProblem) => void;
  };
};

// Everything the main window can ask the main process for. API keys can be set, cleared and
// checked, never read back.
export type AppBridge = {
  settingsGet: () => Promise<Settings>;
  settingsUpdate: (patch: object) => Promise<Result<Settings>>;
  memoryGet: () => Promise<Memory>;
  memoryUpdate: (patch: object) => Promise<Result<Memory>>;
  memoryForgetAll: () => Promise<Result<Memory>>;
  keysSet: (provider: KeyProvider, key: string) => Promise<Result<true>>;
  keysClear: (provider: KeyProvider) => Promise<void>;
  keysHas: (provider: KeyProvider) => Promise<boolean>;
  pickFolder: () => Promise<NamedFolder | null>;
  openMicrophoneSettings: () => Promise<void>;
  openLink: (id: LinkId) => Promise<void>;
  closeWindow: () => Promise<void>;
  version: () => Promise<string>;
  ask: (text: string) => Promise<{ ok: boolean; message: string }>;
  runSkill: (request: object) => Promise<{ ok: boolean; message: string }>;
  activity: () => Promise<ActivityEntry[]>;
};

export const APP_BRIDGE_METHODS = [
  "settingsGet",
  "settingsUpdate",
  "memoryGet",
  "memoryUpdate",
  "memoryForgetAll",
  "keysSet",
  "keysClear",
  "keysHas",
  "pickFolder",
  "openMicrophoneSettings",
  "openLink",
  "closeWindow",
  "version",
  "ask",
  "runSkill",
  "activity",
] as const satisfies readonly (keyof AppBridge)[];

export const appChannel = (method: keyof AppBridge): string => `app:${method}`;
