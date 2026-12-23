import { basename } from "node:path";
import type { ActivityEntry } from "../shared/activity";
import type { Answer } from "../shared/answer";
import type { Exchange } from "../shared/conversation";
import { isLinkId, LINKS } from "../shared/links";
import { applyMemoryPatch, type Memory, type NamedFolder } from "../shared/memory";
import { fail, type Result } from "../shared/result";
import { applySettingsPatch, isKeyProvider, type OrbLook, type Settings } from "../shared/settings";
import { failed, type SkillResult } from "../skills/skill";
import { NOT_UNDERSTOOD } from "./assistant";
import type { VoiceView } from "../shared/voice";
import type { WhisperFiles } from "../shared/whisper-files";
import type { JsonStore } from "./store/json-store";
import type { KeyStore } from "./store/key-store";

export const MICROPHONE_SETTINGS_URL = "ms-settings:privacy-microphone";
export const MAX_REQUEST_LENGTH = 500;
export const RECENT_COUNT = 5;
export const SHORTCUT_REFUSED =
  "I can't use that shortcut. Another app may have it. Try another, like Ctrl + Alt + Space.";

export type AppHandlerDeps = {
  settings: JsonStore<Settings>;
  memory: JsonStore<Memory>;
  keys: Pick<KeyStore, "set" | "clear" | "has">;
  isPackaged: boolean;
  version: string;
  onOrbLook: (look: OrbLook) => void;
  // Registers the shortcut that starts listening; false if Windows won't give it.
  applyShortcut: (text: string) => boolean;
  onDoneSound: (sound: Settings["doneSound"]) => void;
  setLoginItem: (openAtLogin: boolean) => void;
  pickFolder: () => Promise<string | undefined>;
  openExternal: (url: string) => Promise<void>;
  closeWindow: () => void;
  // Runs one skill request through the engine (with orb feedback and the activity log).
  runRequest: (request: unknown) => Promise<SkillResult>;
  // A typed request: brain (or phrase matcher) → engine. See assistant.ts.
  assistantAsk: (text: string) => Promise<Answer>;
  conversation: () => Exchange[];
  // "Forget everything" also forgets the conversation kept on disk.
  clearConversation: () => void;
  recentActivity: (count: number) => ActivityEntry[];
  // Local Whisper's files: whether they're here, and downloading them (ADR 0007).
  whisperFiles: () => WhisperFiles;
  downloadWhisper: () => Promise<Result<true>>;
  // Piper's files (local voice), the same way.
  voiceFiles: () => WhisperFiles;
  downloadVoice: () => Promise<Result<true>>;
  // The microphone button on Home, and what to show while Peb listens.
  toggleVoice: () => void;
  voiceView: () => VoiceView;
};

// What the main window may ask for. Every argument arrives as `unknown` from the window and is
// checked here; nothing a window sends is trusted.
export function createAppHandlers(d: AppHandlerDeps) {
  return {
    settingsGet: (): Settings => d.settings.get(),

    settingsUpdate: (patch: unknown): Result<Settings> => {
      const before = d.settings.get();
      const next = applySettingsPatch(before, patch);
      if (!next.ok) return next;
      const newShortcut = before.shortcut !== next.value.shortcut;
      if (newShortcut && !d.applyShortcut(next.value.shortcut)) return fail(SHORTCUT_REFUSED);
      const saved = d.settings.set(next.value);
      if (!saved.ok) {
        if (newShortcut) d.applyShortcut(before.shortcut);
        return saved;
      }
      if (before.doneSound !== saved.value.doneSound) d.onDoneSound(saved.value.doneSound);
      if (JSON.stringify(before.orb) !== JSON.stringify(saved.value.orb))
        d.onOrbLook(saved.value.orb);
      if (d.isPackaged && before.startWithWindows !== saved.value.startWithWindows) {
        d.setLoginItem(saved.value.startWithWindows);
      }
      return saved;
    },

    memoryGet: (): Memory => d.memory.get(),

    memoryUpdate: (patch: unknown): Result<Memory> => {
      const next = applyMemoryPatch(d.memory.get(), patch);
      return next.ok ? d.memory.set(next.value) : next;
    },

    memoryForgetAll: (): Result<Memory> => {
      const result = d.memory.reset();
      if (result.ok) d.clearConversation();
      return result;
    },

    keysSet: (provider: unknown, key: unknown): Result<true> => {
      if (!isKeyProvider(provider)) return fail("unknown provider");
      if (typeof key !== "string") return fail("That doesn't look like an API key.");
      return d.keys.set(provider, key);
    },

    keysClear: (provider: unknown): void => {
      if (isKeyProvider(provider)) d.keys.clear(provider);
    },

    keysHas: (provider: unknown): boolean => isKeyProvider(provider) && d.keys.has(provider),

    pickFolder: async (): Promise<NamedFolder | null> => {
      const path = await d.pickFolder();
      if (path === undefined) return null;
      // basename ignores trailing separators; a drive root ("D:\") has no name, so keep the path.
      const name = basename(path) || path;
      return { name: name.slice(0, 40), path };
    },

    openMicrophoneSettings: (): Promise<void> => d.openExternal(MICROPHONE_SETTINGS_URL),

    openLink: async (id: unknown): Promise<void> => {
      if (!isLinkId(id)) throw new Error("unknown link");
      await d.openExternal(LINKS[id]);
    },

    closeWindow: (): void => {
      d.closeWindow();
    },

    version: (): string => d.version,

    // A typed request from Home, handed to the assistant (brain, then phrase matcher).
    ask: async (text: unknown): Promise<Answer> => {
      if (typeof text !== "string" || text.trim() === "" || text.length > MAX_REQUEST_LENGTH) {
        return failed(NOT_UNDERSTOOD);
      }
      return d.assistantAsk(text.trim());
    },

    // For developers: run `{ skill, params }` directly. Refused in installed builds.
    runSkill: async (request: unknown): Promise<SkillResult> =>
      d.isPackaged ? failed("That isn't available.") : d.runRequest(request),

    activity: (): ActivityEntry[] => d.recentActivity(RECENT_COUNT),

    conversation: (): Exchange[] => d.conversation(),

    whisperFiles: (): WhisperFiles => d.whisperFiles(),

    // Never waits for the download: the window follows it with whisperFiles.
    downloadWhisper: (): Result<true> => {
      void d.downloadWhisper();
      return { ok: true, value: true };
    },

    voiceFiles: (): WhisperFiles => d.voiceFiles(),

    downloadVoice: (): Result<true> => {
      void d.downloadVoice();
      return { ok: true, value: true };
    },

    voiceToggle: (): void => {
      d.toggleVoice();
    },

    voiceView: (): VoiceView => d.voiceView(),
  };
}

export type AppHandlers = ReturnType<typeof createAppHandlers>;
