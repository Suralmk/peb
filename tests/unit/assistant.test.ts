import { describe, expect, it } from "vitest";
import { createAssistant } from "../../src/main/assistant";
import type { BrainChoice } from "../../src/main/brain";
import type { OrbState } from "../../src/shared/orb";
import type { BrainProvider } from "../../src/shared/settings";
import type { Capabilities } from "../../src/skills/capabilities";
import { runSkill } from "../../src/skills/engine";
import { SKILLS } from "../../src/skills/registry";
import { stubCapabilities } from "../helpers/stub-capabilities";

type FakeLearner = {
  recall: (text: string) => { skill: string; params: Record<string, unknown> } | undefined;
  record: (text: string, request: { skill: string; params: unknown }, message: string) => void;
};

function setup(choice: BrainChoice, provider: BrainProvider = "openai", learner?: FakeLearner) {
  const launched: string[] = [];
  const asked: string[] = [];
  const states: OrbState[] = [];
  const ctx: Capabilities = {
    ...stubCapabilities(),
    apps: {
      find: (name) => Promise.resolve({ kind: "one", item: { name, appId: `id-${name}` } }),
      launch: (app) => {
        launched.push(app.name);
        return Promise.resolve();
      },
    },
    folders: { find: () => Promise.resolve({ kind: "none" }), open: () => Promise.resolve() },
    editors: { preferred: () => "vscode", open: () => Promise.resolve(true) },
    links: { open: () => Promise.resolve() },
  };
  const assistant = createAssistant({
    brain: {
      choose: (text) => {
        asked.push(text);
        return Promise.resolve(choice);
      },
    },
    provider: () => provider,
    folderNames: () => ["Downloads"],
    run: (request) => runSkill(request, { registry: SKILLS, isEnabled: () => true, ctx }),
    setOrb: (s) => states.push(s),
    ...(learner === undefined ? {} : { learner }),
  });
  return { assistant, launched, asked, states };
}

describe("createAssistant", () => {
  it("runs the skill the brain chose", async () => {
    const t = setup({
      kind: "request",
      request: { skill: "open-app", params: { app: "Spotify" } },
    });
    expect(await t.assistant.ask("play some music in spotify")).toEqual({
      ok: true,
      message: "Opened Spotify.",
    });
    expect(t.launched).toEqual(["Spotify"]);
    expect(t.states[0]).toBe("working");
  });

  it("refuses a skill that isn't registered, and runs nothing", async () => {
    const t = setup({ kind: "request", request: { skill: "run-shell", params: { cmd: "del" } } });
    const result = await t.assistant.ask("delete everything");
    expect(result).toEqual({ ok: false, message: "I don't know how to do that yet." });
    expect(t.launched).toEqual([]);
  });

  it("refuses bad parameters from the brain in plain words", async () => {
    const t = setup({ kind: "request", request: { skill: "open-app", params: { app: 42 } } });
    expect((await t.assistant.ask("x")).ok).toBe(false);
    expect(t.launched).toEqual([]);
  });

  it("answers plainly when no skill fits, without trying the phrase matcher", async () => {
    const t = setup({ kind: "text", text: "" });
    expect(await t.assistant.ask("open the pod bay doors")).toEqual({
      ok: false,
      message: "I can't do that yet. You can see what I can do in Skills.",
    });
    expect(t.launched).toEqual([]);
    // Left working: the caller settles it (speaking while Peb says it, or idle).
    expect(t.states.at(-1)).toBe("working");
  });

  it("gives the brain's own short answer as a reply when no skill fits", async () => {
    const t = setup({ kind: "text", text: "**15% of 80** is 12." });
    expect(await t.assistant.ask("what's 15% of 80")).toEqual({
      ok: true,
      message: "15% of 80 is 12.",
      reply: true,
    });
    expect(t.launched).toEqual([]);
    expect(t.states.at(-1)).toBe("working");
  });

  it("passes the conversation so far to the brain", async () => {
    let seen: unknown;
    const assistant = createAssistant({
      brain: {
        choose: (_text, history) => {
          seen = history;
          return Promise.resolve({ kind: "text", text: "Sure." });
        },
      },
      provider: () => "gemini",
      folderNames: () => [],
      run: () => Promise.resolve({ ok: true, message: "x" }),
      setOrb: () => undefined,
    });
    await assistant.ask("and tomorrow?", [{ role: "user", text: "hi" }]);
    expect(seen).toEqual([{ role: "user", text: "hi" }]);
  });

  it("does one thing at a time", async () => {
    expect((await setup({ kind: "many" }).assistant.ask("open a and b")).message).toBe(
      "I can only do one thing at a time for now.",
    );
  });

  it("uses the phrase matcher when no brain is set up", async () => {
    const t = setup({ kind: "not-set-up" });
    expect(await t.assistant.ask("open notepad")).toEqual({ ok: true, message: "Opened notepad." });
    expect((await t.assistant.ask("what's the weather like")).message).toBe(
      `I can't understand that yet. Try "open Downloads" or "search YouTube for lo-fi".`,
    );
  });

  it("falls back to the phrase matcher when the brain can't be reached", async () => {
    const t = setup({ kind: "error", error: "unreachable" });
    expect((await t.assistant.ask("open notepad")).ok).toBe(true);
    expect((await t.assistant.ask("tell me a joke")).message).toBe(
      "I couldn't reach OpenAI. Check your connection and try again.",
    );
  });

  it("explains brain problems in plain words when the matcher can't help either", async () => {
    const msg = async (choice: BrainChoice, provider?: BrainProvider) =>
      (await setup(choice, provider).assistant.ask("tell me a joke")).message;
    expect(await msg({ kind: "error", error: "auth" }, "anthropic")).toBe(
      "Your Anthropic key didn't work. You can change it in Settings.",
    );
    expect(await msg({ kind: "error", error: "busy" }, "gemini")).toBe(
      "Google Gemini is busy right now. Try again in a moment.",
    );
    expect(await msg({ kind: "error", error: "unreachable" }, "ollama")).toBe(
      "I couldn't reach Ollama. Make sure it's running, then try again.",
    );
    expect(await msg({ kind: "error", error: "missing-model" }, "ollama")).toBe(
      "Ollama needs the qwen3:4b model first. Download it in Ollama, then try again.",
    );
    expect(await msg({ kind: "error", error: "failed" })).toBe(
      "OpenAI didn't give me an answer I can use. Try again.",
    );
  });
});

describe("slow brains", () => {
  it("says the brain took too long, not that it can't be reached", async () => {
    expect(
      (await setup({ kind: "error", error: "slow" }, "anthropic").assistant.ask("tell me a joke"))
        .message,
    ).toBe("Anthropic took too long to answer. Try again.");
    expect(
      (await setup({ kind: "error", error: "slow" }, "ollama").assistant.ask("tell me a joke"))
        .message,
    ).toBe(
      "Ollama took too long to answer. It may still be starting up, so try again in a moment.",
    );
  });

  it("runs a learned shortcut without asking the brain", async () => {
    const learner: FakeLearner = {
      recall: (text) =>
        text === "play music" ? { skill: "open-app", params: { app: "Spotify" } } : undefined,
      record: () => undefined,
    };
    const t = setup({ kind: "text", text: "" }, "gemini", learner);
    expect(await t.assistant.ask("play music")).toEqual({ ok: true, message: "Opened Spotify." });
    expect(t.asked).toEqual([]);
    expect(t.launched).toEqual(["Spotify"]);
  });

  it("tells the learner about each request the brain got right", async () => {
    const seen: string[] = [];
    const learner: FakeLearner = {
      recall: () => undefined,
      record: (text, request, message) => seen.push(`${text} -> ${request.skill} (${message})`),
    };
    const t = setup(
      { kind: "request", request: { skill: "open-app", params: { app: "Spotify" } } },
      "gemini",
      learner,
    );
    await t.assistant.ask("play music");
    expect(seen).toEqual(["play music -> open-app (Opened Spotify.)"]);
  });

  it("learns nothing from failures or from the phrase matcher", async () => {
    const seen: string[] = [];
    const learner: FakeLearner = {
      recall: () => undefined,
      record: (text) => seen.push(text),
    };
    const failing = setup(
      { kind: "request", request: { skill: "open-app", params: { app: 42 } } },
      "gemini",
      learner,
    );
    await failing.assistant.ask("open the thing");
    const matcher = setup({ kind: "error", error: "unreachable" }, "gemini", learner);
    await matcher.assistant.ask("open spotify");
    expect(seen).toEqual([]);
  });
});
