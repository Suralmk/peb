import { describe, expect, it } from "vitest";
import { brainTimeoutFor, createBrain } from "../../src/main/brain";
import type { LlmProvider, ProviderInput, BrainReply } from "../../src/providers/llm/types";
import type { BrainProvider } from "../../src/shared/settings";
import { SKILLS } from "../../src/skills/registry";

function setup(o: {
  provider?: BrainProvider;
  key?: string | undefined;
  reply?: BrainReply;
  enabled?: string[];
  context?: () => string;
}) {
  const seen: ProviderInput[] = [];
  const fake: LlmProvider = (input) => {
    seen.push(input);
    return Promise.resolve(o.reply ?? { kind: "text", text: "" });
  };
  const brain = createBrain({
    provider: () => o.provider ?? "openai",
    keyFor: () => o.key,
    skills: () => SKILLS.filter((s) => (o.enabled ?? SKILLS.map((x) => x.name)).includes(s.name)),
    llm: { openai: fake, anthropic: fake, gemini: fake, ollama: fake },
    fetch: () => Promise.reject(new Error("no network in tests")),
    ...(o.context === undefined ? {} : { context: o.context }),
  });
  return { brain, seen };
}

describe("createBrain", () => {
  it("is not set up when the chosen cloud provider has no key, and sends nothing", async () => {
    const { brain, seen } = setup({ provider: "anthropic", key: undefined });
    expect(await brain.choose("open spotify")).toEqual({ kind: "not-set-up" });
    expect(seen).toHaveLength(0);
  });

  it("needs no key for Ollama", async () => {
    const { brain, seen } = setup({ provider: "ollama", key: undefined });
    await brain.choose("open spotify");
    expect(seen).toHaveLength(1);
    expect(seen[0]?.key).toBe("");
  });

  it("offers only the enabled skills, as snake_case tools with examples and schemas", async () => {
    const { brain, seen } = setup({ key: "k-123", enabled: ["open-app", "web-search"] });
    await brain.choose("open spotify");
    const tools = seen[0]?.tools ?? [];
    expect(tools.map((t) => t.name)).toEqual(["open_app", "web_search"]);
    expect(tools[0]?.description).toContain('"Open Spotify"');
    expect(tools[0]?.parameters).toMatchObject({ type: "object", required: ["app"] });
    expect(seen[0]?.text).toBe("open spotify");
    expect(seen[0]?.key).toBe("k-123");
  });

  it("maps a tool call back to its skill", async () => {
    const { brain } = setup({
      key: "k",
      reply: { kind: "call", name: "open_folder_in_editor", args: { folder: "x" } },
    });
    expect(await brain.choose("open x in code")).toEqual({
      kind: "request",
      request: { skill: "open-folder-in-editor", params: { folder: "x" } },
    });
  });

  it("passes an unknown tool name through unchanged, for the engine to refuse", async () => {
    const { brain } = setup({
      key: "k",
      reply: { kind: "call", name: "run_shell", args: { cmd: "del" } },
    });
    expect(await brain.choose("x")).toEqual({
      kind: "request",
      request: { skill: "run_shell", params: { cmd: "del" } },
    });
  });

  it("reads the personal context fresh for every request", async () => {
    let name = "Sami";
    const { brain, seen } = setup({ key: "k", context: () => `The user's name is ${name}.` });
    await brain.choose("hi");
    name = "Abel";
    await brain.choose("hi again");
    expect(seen.map((s) => s.context)).toEqual([
      "The user's name is Sami.",
      "The user's name is Abel.",
    ]);
  });

  it("still talks when every skill is off, offering no tools", async () => {
    const { brain, seen } = setup({ key: "k", enabled: [], reply: { kind: "text", text: "Hi!" } });
    expect(await brain.choose("how are you?")).toEqual({ kind: "text", text: "Hi!" });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.tools).toEqual([]);
  });

  it("passes text replies, several calls and errors through", async () => {
    expect(await setup({ key: "k", reply: { kind: "many" } }).brain.choose("x")).toEqual({
      kind: "many",
    });
    expect(
      await setup({ key: "k", reply: { kind: "error", error: "busy" } }).brain.choose("x"),
    ).toEqual({
      kind: "error",
      error: "busy",
    });
  });

  it("gives up after the time limit", async () => {
    const never: LlmProvider = ({ signal }) =>
      new Promise((resolve) => {
        signal.addEventListener("abort", () => {
          resolve({ kind: "error", error: "unreachable" });
        });
      });
    const brain = createBrain({
      provider: () => "ollama",
      keyFor: () => undefined,
      skills: () => SKILLS,
      llm: { openai: never, anthropic: never, gemini: never, ollama: never },
      fetch: () => Promise.reject(new Error("x")),
      timeoutMs: 20,
    });
    expect(await brain.choose("x")).toEqual({ kind: "error", error: "unreachable" });
  });
});

describe("time limits", () => {
  it("gives Ollama longer than cloud providers, since local models load first", () => {
    expect(brainTimeoutFor("ollama")).toBeGreaterThan(brainTimeoutFor("openai"));
    expect(brainTimeoutFor("openai")).toBe(15_000);
  });
});
