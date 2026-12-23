import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createAppHandlers, SHORTCUT_REFUSED, type AppHandlerDeps } from "../../src/main/app-ipc";
import { createJsonStore } from "../../src/main/store/json-store";
import { createKeyStore } from "../../src/main/store/key-store";
import { DEFAULT_MEMORY, validateMemory } from "../../src/shared/memory";
import type { OrbLook } from "../../src/shared/settings";
import { DEFAULT_SETTINGS, validateSettings } from "../../src/shared/settings";

const flip = (b: Buffer): Buffer => Buffer.from(b.map((x) => x ^ 0x5a));

function setup(over: Partial<AppHandlerDeps> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "peb-ipc-"));
  const calls = {
    looks: [] as OrbLook[],
    login: [] as boolean[],
    opened: [] as string[],
    closed: 0,
    requests: [] as unknown[],
    asked: [] as string[],
    shortcuts: [] as string[],
    sounds: [] as string[],
    whisperDownloads: 0,
    conversationCleared: 0,
    voiceToggles: 0,
  };
  const deps: AppHandlerDeps = {
    settings: createJsonStore(join(dir, "settings.json"), DEFAULT_SETTINGS, validateSettings),
    memory: createJsonStore(join(dir, "memory.json"), DEFAULT_MEMORY, validateMemory),
    keys: createKeyStore(join(dir, "keys"), {
      isEncryptionAvailable: () => true,
      encryptString: (s) => flip(Buffer.from(s, "utf8")),
      decryptString: (b) => flip(b).toString("utf8"),
    }),
    isPackaged: true,
    version: "0.1.0",
    onOrbLook: (look) => calls.looks.push(look),
    applyShortcut: (text) => {
      calls.shortcuts.push(text);
      return text !== "Alt + F4";
    },
    onDoneSound: (sound) => calls.sounds.push(sound),
    setLoginItem: (open) => calls.login.push(open),
    pickFolder: () => Promise.resolve(String.raw`C:\Users\you\Projects\portfolio`),
    openExternal: (url) => {
      calls.opened.push(url);
      return Promise.resolve();
    },
    closeWindow: () => {
      calls.closed += 1;
    },
    runRequest: (request) => {
      calls.requests.push(request);
      return Promise.resolve({ ok: true, message: "Done." });
    },
    conversation: () => [],
    clearConversation: () => {
      calls.conversationCleared += 1;
    },
    toggleVoice: () => {
      calls.voiceToggles += 1;
    },
    voiceView: () => ({ state: "listening", pill: { mode: "words", text: "open down" } }),
    voiceFiles: () => ({ kind: "ready" }),
    downloadVoice: () => Promise.resolve({ ok: true, value: true }),
    assistantAsk: (text) => {
      calls.asked.push(text);
      return Promise.resolve({ ok: true, message: "Asked." });
    },
    recentActivity: () => [
      { at: "2026-12-09T10:00:00.000Z", message: "Opened Spotify.", ok: true },
    ],
    whisperFiles: () => ({ kind: "downloading", percent: 40 }),
    downloadWhisper: () => {
      calls.whisperDownloads += 1;
      return new Promise(() => undefined); // Never ends: the handler must not wait for it.
    },
    ...over,
  };
  return { handlers: createAppHandlers(deps), calls, deps };
}

describe("createAppHandlers", () => {
  it("saves a valid settings change", () => {
    const { handlers } = setup();
    const result = handlers.settingsUpdate({ wakeWord: "Hi Peb" });
    expect(result.ok).toBe(true);
    expect(handlers.settingsGet().wakeWord).toBe("Hi Peb");
  });

  it("rejects a bad settings change and keeps what was saved", () => {
    const { handlers } = setup();
    expect(handlers.settingsUpdate({ brain: "gpt" }).ok).toBe(false);
    expect(handlers.settingsGet().brain).toBe("openai");
  });

  it("applies orb look changes to the desktop orb", () => {
    const { handlers, calls } = setup();
    handlers.settingsUpdate({ orb: { size: "large" } });
    expect(calls.looks).toEqual([{ ...DEFAULT_SETTINGS.orb, size: "large" }]);
  });

  it("does not touch the orb when other settings change", () => {
    const { handlers, calls } = setup();
    handlers.settingsUpdate({ wakeWord: "Hi Peb" });
    expect(calls.looks).toEqual([]);
  });

  it("applies a new shortcut before saving it", () => {
    const { handlers, calls, deps } = setup();
    expect(handlers.settingsUpdate({ shortcut: "Alt + F9" }).ok).toBe(true);
    expect(calls.shortcuts).toEqual(["Alt + F9"]);
    expect(deps.settings.get().shortcut).toBe("Alt + F9");
  });

  it("refuses a shortcut Windows won't give, and keeps the old one saved", () => {
    const { handlers, deps } = setup();
    const result = handlers.settingsUpdate({ shortcut: "Alt + F4" });
    expect(result).toEqual({ ok: false, error: SHORTCUT_REFUSED });
    expect(deps.settings.get().shortcut).toBe(DEFAULT_SETTINGS.shortcut);
  });

  it("leaves the shortcut alone when other settings change", () => {
    const { handlers, calls } = setup();
    handlers.settingsUpdate({ wakeWord: "Hi Peb" });
    expect(calls.shortcuts).toEqual([]);
  });

  it("tells the orb about a new done sound", () => {
    const { handlers, calls } = setup();
    handlers.settingsUpdate({ doneSound: "pop" });
    handlers.settingsUpdate({ wakeWord: "Hi Peb" });
    expect(calls.sounds).toEqual(["pop"]);
  });

  it("turns start with Windows off in an installed build", () => {
    const { handlers, calls } = setup();
    handlers.settingsUpdate({ startWithWindows: false });
    expect(calls.login).toEqual([false]);
  });

  it("never registers start with Windows in development", () => {
    const { handlers, calls } = setup({ isPackaged: false });
    handlers.settingsUpdate({ startWithWindows: false });
    expect(calls.login).toEqual([]);
  });

  it("forgets everything Peb knows about you, the conversation too", () => {
    const { handlers, calls } = setup();
    handlers.memoryUpdate({ profile: { name: "Sami", about: "I like short answers." } });
    handlers.memoryUpdate({ notes: [{ text: "Sister is Sara", at: "2026-12-16T10:00:00Z" }] });
    expect(handlers.memoryForgetAll()).toEqual({ ok: true, value: DEFAULT_MEMORY });
    expect(calls.conversationCleared).toBe(1);
  });

  it("accepts a key only for providers that need one", () => {
    const { handlers } = setup();
    expect(handlers.keysSet("openai", "sk-test-1234567890").ok).toBe(true);
    expect(handlers.keysHas("openai")).toBe(true);
    expect(handlers.keysSet("ollama", "sk-test-1234567890").ok).toBe(false);
    expect(handlers.keysSet(42, "sk-test-1234567890").ok).toBe(false);
  });

  it("rejects a key that is too short", () => {
    expect(setup().handlers.keysSet("openai", "short").ok).toBe(false);
  });

  it("never hands a key back", () => {
    const { handlers } = setup();
    handlers.keysSet("openai", "sk-test-1234567890");
    expect(JSON.stringify(handlers.settingsGet())).not.toContain("sk-test");
    expect(handlers.keysHas("openai")).toBe(true);
  });

  it("names a picked folder after its last part", async () => {
    const { handlers } = setup();
    expect(await handlers.pickFolder()).toEqual({
      name: "portfolio",
      path: String.raw`C:\Users\you\Projects\portfolio`,
    });
  });

  it("returns nothing when the folder picker is cancelled", async () => {
    const { handlers } = setup({ pickFolder: () => Promise.resolve(undefined) });
    expect(await handlers.pickFolder()).toBeNull();
  });

  it("starts the Whisper download without waiting for it, and reports its state", () => {
    const { handlers, calls } = setup();
    expect(handlers.downloadWhisper()).toEqual({ ok: true, value: true });
    expect(calls.whisperDownloads).toBe(1);
    expect(handlers.whisperFiles()).toEqual({ kind: "downloading", percent: 40 });
  });

  it("opens only known links", async () => {
    const { handlers, calls } = setup();
    await handlers.openLink("repo");
    await handlers.openLink("releases");
    await expect(handlers.openLink("https://evil.example")).rejects.toThrow();
    expect(calls.opened).toEqual([
      "https://github.com/Suralmk/peb",
      "https://github.com/Suralmk/peb/releases",
    ]);
  });

  it("opens the Windows microphone settings page", async () => {
    const { handlers, calls } = setup();
    await handlers.openMicrophoneSettings();
    expect(calls.opened).toEqual(["ms-settings:privacy-microphone"]);
  });
});

describe("forget everything", () => {
  it("reports success with the emptied memory", () => {
    const { handlers } = setup();
    handlers.memoryUpdate({ profile: { name: "Sami" } });
    const result = handlers.memoryForgetAll();
    expect(result.ok && result.value).toEqual(DEFAULT_MEMORY);
  });
});

describe("typed requests", () => {
  it("hands typed text to the assistant", async () => {
    const { handlers, calls } = setup();
    expect(await handlers.ask("open my portfolio in VS Code")).toEqual({
      ok: true,
      message: "Asked.",
    });
    expect(calls.asked).toEqual(["open my portfolio in VS Code"]);
  });

  it("says plainly when there is nothing to ask, and asks nothing", async () => {
    const { handlers, calls } = setup();
    expect((await handlers.ask("   ")).message).toBe(
      `I can't understand that yet. Try "open Downloads" or "search YouTube for lo-fi".`,
    );
    expect(calls.asked).toEqual([]);
  });

  it("refuses text that is not text or is too long", async () => {
    const { handlers, calls } = setup();
    expect((await handlers.ask(42)).ok).toBe(false);
    expect((await handlers.ask("open " + "x".repeat(600))).ok).toBe(false);
    expect(calls.asked).toEqual([]);
  });

  it("lets developers run a skill directly, but not in an installed build", async () => {
    const dev = setup({ isPackaged: false });
    await dev.handlers.runSkill({ skill: "open-app", params: { app: "spotify" } });
    expect(dev.calls.requests).toHaveLength(1);
    const installed = setup({ isPackaged: true });
    expect((await installed.handlers.runSkill({ skill: "open-app", params: {} })).ok).toBe(false);
    expect(installed.calls.requests).toEqual([]);
  });

  it("lists recent activity", () => {
    expect(setup().handlers.activity()).toHaveLength(1);
  });
});

describe("the microphone button on Home", () => {
  it("toggles listening once per press and reports what to show", () => {
    const { handlers, calls } = setup();
    handlers.voiceToggle();
    expect(calls.voiceToggles).toBe(1);
    expect(handlers.voiceView()).toEqual({
      state: "listening",
      pill: { mode: "words", text: "open down" },
    });
  });
});
