import { basename } from "node:path";
import { isLinkId, LINKS } from "../shared/links";
import { applyMemoryPatch, DEFAULT_MEMORY, type Memory, type NamedFolder } from "../shared/memory";
import { fail, type Result } from "../shared/result";
import { applySettingsPatch, isKeyProvider, type OrbLook, type Settings } from "../shared/settings";
import type { JsonStore } from "./store/json-store";
import type { KeyStore } from "./store/key-store";

export const MICROPHONE_SETTINGS_URL = "ms-settings:privacy-microphone";

export type AppHandlerDeps = {
  settings: JsonStore<Settings>;
  memory: JsonStore<Memory>;
  keys: Pick<KeyStore, "set" | "clear" | "has">;
  isPackaged: boolean;
  version: string;
  onOrbLook: (look: OrbLook) => void;
  setLoginItem: (openAtLogin: boolean) => void;
  pickFolder: () => Promise<string | undefined>;
  openExternal: (url: string) => Promise<void>;
  closeWindow: () => void;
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
      const saved = d.settings.set(next.value);
      if (!saved.ok) return saved;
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

    memoryForgetAll: (): Memory => {
      d.memory.reset();
      return structuredClone(DEFAULT_MEMORY);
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
  };
}

export type AppHandlers = ReturnType<typeof createAppHandlers>;
