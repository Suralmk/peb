import type { WhisperFiles } from "./whisper-files";
import type { ActivityEntry } from "./activity";
import type { Answer } from "./answer";
import type { Exchange } from "./conversation";
import type { LinkId } from "./links";
import type { Memory, NamedFolder } from "./memory";
import type { OrbState } from "./orb";
import type { Result } from "./result";
import type { KeyProvider, OrbLook, Settings } from "./settings";
import type {
  CaptureCommand,
  CaptureProblem,
  Pill,
  SpeechLine,
  SpeechPiece,
  VoiceView,
} from "./voice";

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
    // Pieces of the sentence while it is said (16 kHz mono 16-bit), for live ears.
    audioChunk: (samples: ArrayBuffer) => void;
    // Spoken answers: play a line, stop playing, and say when a line has finished.
    onSpeak: (callback: (line: SpeechLine) => void) => void;
    // A streamed line, piece by piece.
    onSpeakPiece: (callback: (piece: SpeechPiece) => void) => void;
    onSpeakStop: (callback: () => void) => void;
    spoken: (id: number) => void;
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
  ask: (text: string) => Promise<Answer>;
  // This session's exchanges on Home and by voice, oldest first (memory only, never saved).
  conversation: () => Promise<Exchange[]>;
  runSkill: (request: object) => Promise<{ ok: boolean; message: string }>;
  activity: () => Promise<ActivityEntry[]>;
  whisperFiles: () => Promise<WhisperFiles>;
  downloadWhisper: () => Promise<Result<true>>;
  voiceFiles: () => Promise<WhisperFiles>;
  downloadVoice: () => Promise<Result<true>>;
  // The microphone button on Home: the same as the shortcut (start listening, or stop early).
  voiceToggle: () => Promise<void>;
  voiceView: () => Promise<VoiceView>;
};

// What the main process tells the main window on its own. Returns a function that stops it.
export type AppEvents = {
  onVoice: (callback: (view: VoiceView) => void) => () => void;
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
  "conversation",
  "runSkill",
  "activity",
  "whisperFiles",
  "downloadWhisper",
  "voiceFiles",
  "downloadVoice",
  "voiceToggle",
  "voiceView",
] as const satisfies readonly (keyof AppBridge)[];

export const APP_VOICE_EVENT = "app:voice-changed";
export const appChannel = (method: keyof AppBridge): string => `app:${method}`;
