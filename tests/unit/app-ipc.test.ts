import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createAppHandlers, type AppHandlerDeps } from "../../src/main/app-ipc";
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
    folderNames: () => ["portfolio"],
    recentActivity: () => [
      { at: "2026-12-09T10:00:00.000Z", message: "Opened Spotify.", ok: true },
    ],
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

  it("forgets everything Peb knows about you", () => {
    const { handlers } = setup();
    handlers.memoryUpdate({ profile: { name: "Sami" } });
    expect(handlers.memoryForgetAll()).toEqual({ ok: true, value: DEFAULT_MEMORY });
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

  it("opens only known links", async () => {
    const { handlers, calls } = setup();
    await handlers.openLink("repo");
    await expect(handlers.openLink("https://evil.example")).rejects.toThrow();
    expect(calls.opened).toEqual(["https://github.com/Suralmk/peb"]);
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
  it("turns a phrase into a skill request", async () => {
    const { handlers, calls } = setup();
    expect(await handlers.ask("open my portfolio in VS Code")).toEqual({
      ok: true,
      message: "Done.",
    });
    expect(calls.requests).toEqual([
      { skill: "open-folder-in-editor", params: { folder: "portfolio", editor: "vscode" } },
    ]);
  });

  it("says plainly when it doesn't understand, and runs nothing", async () => {
    const { handlers, calls } = setup();
    const result = await handlers.ask("what's the time");
    expect(result.ok).toBe(false);
    expect(result.message).toBe(
      `I can't understand that yet. Try "open Downloads" or "search YouTube for lo-fi".`,
    );
    expect(calls.requests).toEqual([]);
  });

  it("refuses text that is not text or is too long", async () => {
    const { handlers, calls } = setup();
    expect((await handlers.ask(42)).ok).toBe(false);
    expect((await handlers.ask("open " + "x".repeat(600))).ok).toBe(false);
    expect(calls.requests).toEqual([]);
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
