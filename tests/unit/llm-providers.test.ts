import { afterEach, describe, expect, it, vi } from "vitest";
import { LLM_PROVIDERS } from "../../src/providers/llm/providers";
import type { BrainReply, ProviderInput, ToolSpec } from "../../src/providers/llm/types";
import type { BrainProvider } from "../../src/shared/settings";

const KEY = "sk-secret-0123456789abcdef";

const TOOLS: ToolSpec[] = [
  {
    name: "open_app",
    description: 'Open an app. Examples: "Open Spotify".',
    parameters: {
      type: "object",
      properties: { app: { type: "string", minLength: 1, maxLength: 80 } },
      required: ["app"],
      additionalProperties: false,
    },
  },
];

type Call = { url: string; init: RequestInit; body: string };

function fakeFetch(status: number, body: unknown) {
  const calls: Call[] = [];
  const fn: typeof fetch = (url, init) => {
    const sent = init?.body;
    calls.push({
      url: url instanceof Request ? url.url : url.toString(),
      init: init ?? {},
      body: typeof sent === "string" ? sent : "",
    });
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };
  return { fetch: fn, calls };
}

const input = (f: typeof fetch): ProviderInput => ({
  text: "open spotify please",
  tools: TOOLS,
  key: KEY,
  fetch: f,
  signal: new AbortController().signal,
});

const bodyOf = (call: Call | undefined): Record<string, unknown> =>
  JSON.parse(call?.body ?? "{}") as Record<string, unknown>;
const headersOf = (call: Call | undefined): Record<string, string> =>
  (call?.init.headers ?? {}) as Record<string, string>;

// What each provider returns when the model calls open_app { app: "Spotify" }.
const CALL_REPLY: Record<BrainProvider, unknown> = {
  openai: {
    output: [
      { type: "reasoning", id: "r1" },
      { type: "function_call", call_id: "c1", name: "open_app", arguments: '{"app":"Spotify"}' },
    ],
  },
  anthropic: {
    stop_reason: "tool_use",
    content: [{ type: "tool_use", id: "t1", name: "open_app", input: { app: "Spotify" } }],
  },
  gemini: {
    candidates: [
      { content: { parts: [{ functionCall: { name: "open_app", args: { app: "Spotify" } } }] } },
    ],
  },
  ollama: {
    message: {
      role: "assistant",
      content: "",
      tool_calls: [{ function: { name: "open_app", arguments: { app: "Spotify" } } }],
    },
  },
};

const TEXT_REPLY: Record<BrainProvider, unknown> = {
  openai: { output: [{ type: "message", content: [{ type: "output_text", text: "Hi" }] }] },
  anthropic: { stop_reason: "end_turn", content: [{ type: "text", text: "Hi" }] },
  gemini: { candidates: [{ content: { parts: [{ text: "Hi" }] } }] },
  ollama: { message: { role: "assistant", content: "Hi" } },
};

const TWO_CALLS: Record<BrainProvider, unknown> = {
  openai: {
    output: [
      { type: "function_call", name: "open_app", arguments: '{"app":"a"}' },
      { type: "function_call", name: "open_app", arguments: '{"app":"b"}' },
    ],
  },
  anthropic: {
    content: [
      { type: "tool_use", name: "open_app", input: { app: "a" } },
      { type: "tool_use", name: "open_app", input: { app: "b" } },
    ],
  },
  gemini: {
    candidates: [
      {
        content: {
          parts: [
            { functionCall: { name: "open_app", args: { app: "a" } } },
            { functionCall: { name: "open_app", args: { app: "b" } } },
          ],
        },
      },
    ],
  },
  ollama: {
    message: {
      tool_calls: [
        { function: { name: "open_app", arguments: { app: "a" } } },
        { function: { name: "open_app", arguments: { app: "b" } } },
      ],
    },
  },
};

const PROVIDERS = Object.keys(LLM_PROVIDERS) as BrainProvider[];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("request shapes", () => {
  it("OpenAI: Responses API, key as a bearer token, tools as functions, nothing stored", async () => {
    const f = fakeFetch(200, CALL_REPLY.openai);
    await LLM_PROVIDERS.openai(input(f.fetch));
    expect(f.calls[0]?.url).toBe("https://api.openai.com/v1/responses");
    expect(headersOf(f.calls[0])["authorization"]).toBe(`Bearer ${KEY}`);
    const body = bodyOf(f.calls[0]);
    expect(body).toMatchObject({
      model: "gpt-6-luna",
      input: [{ role: "user", content: "open spotify please" }],
      tool_choice: "auto",
      parallel_tool_calls: false,
      store: false,
    });
    expect(body["tools"]).toEqual([
      {
        type: "function",
        name: "open_app",
        description: TOOLS[0]?.description,
        parameters: TOOLS[0]?.parameters,
        strict: false,
      },
    ]);
  });

  it("Anthropic: Messages API with version header, key header, tools and low effort", async () => {
    const f = fakeFetch(200, CALL_REPLY.anthropic);
    await LLM_PROVIDERS.anthropic(input(f.fetch));
    expect(f.calls[0]?.url).toBe("https://api.anthropic.com/v1/messages");
    expect(headersOf(f.calls[0])).toMatchObject({
      "x-api-key": KEY,
      "anthropic-version": "2026-10-21",
    });
    const body = bodyOf(f.calls[0]);
    expect(body).toMatchObject({
      model: "claude-opus-5-5",
      messages: [{ role: "user", content: "open spotify please" }],
      tool_choice: { type: "auto", disable_parallel_tool_use: true },
      output_config: { effort: "low" },
    });
    expect(body["tools"]).toEqual([
      { name: "open_app", description: TOOLS[0]?.description, input_schema: TOOLS[0]?.parameters },
    ]);
  });

  it("Gemini: generateContent with the key in a header, never in the URL", async () => {
    const f = fakeFetch(200, CALL_REPLY.gemini);
    await LLM_PROVIDERS.gemini(input(f.fetch));
    expect(f.calls[0]?.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    );
    expect(headersOf(f.calls[0])["x-goog-api-key"]).toBe(KEY);
    const body = bodyOf(f.calls[0]);
    expect(body).toMatchObject({
      contents: [{ role: "user", parts: [{ text: "open spotify please" }] }],
      tools: [
        {
          functionDeclarations: [
            {
              name: "open_app",
              description: TOOLS[0]?.description,
              parametersJsonSchema: TOOLS[0]?.parameters,
            },
          ],
        },
      ],
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
    });
  });

  it("Ollama: local chat API, no key sent", async () => {
    const f = fakeFetch(200, CALL_REPLY.ollama);
    await LLM_PROVIDERS.ollama({ ...input(f.fetch), key: "" });
    expect(f.calls[0]?.url).toBe("http://127.0.0.1:11434/api/chat");
    expect(JSON.stringify(headersOf(f.calls[0]))).not.toMatch(/authorization|api-key/i);
    expect(bodyOf(f.calls[0])).toMatchObject({
      model: "qwen3:4b",
      think: false,
      stream: false,
      tools: [
        { type: "function", function: { name: "open_app", parameters: TOOLS[0]?.parameters } },
      ],
    });
  });

  it.each(PROVIDERS)(
    "%s: sends the instruction and the sentence, nothing else about the user",
    async (id) => {
      const f = fakeFetch(200, CALL_REPLY[id]);
      await LLM_PROVIDERS[id](input(f.fetch));
      const sent = f.calls[0]?.body ?? "";
      expect(sent).toContain("open spotify please");
      expect(sent).toContain("Call at most one tool");
      expect(f.calls[0]?.url).not.toContain(KEY);
      expect(f.calls[0]?.init.method).toBe("POST");
      expect(f.calls[0]?.init.signal).toBeDefined();
    },
  );
});

describe("personal context and chat without skills (v0.3.0)", () => {
  it.each(PROVIDERS)("%s: adds what Peb knows about the user to the instructions", async (id) => {
    const f = fakeFetch(200, TEXT_REPLY[id]);
    await LLM_PROVIDERS[id]({ ...input(f.fetch), context: "The user's name is Sami." });
    const sent = f.calls[0]?.body ?? "";
    expect(sent).toContain("Call at most one tool");
    expect(sent).toContain("About the user:");
    expect(sent).toContain("The user's name is Sami.");
  });

  it.each(PROVIDERS)("%s: sends no context section when there is none", async (id) => {
    const f = fakeFetch(200, TEXT_REPLY[id]);
    await LLM_PROVIDERS[id](input(f.fetch));
    expect(f.calls[0]?.body).not.toContain("About the user:");
  });

  it.each(PROVIDERS)("%s: with every skill off, sends no tools and still talks", async (id) => {
    const f = fakeFetch(200, TEXT_REPLY[id]);
    const reply = await LLM_PROVIDERS[id]({ ...input(f.fetch), tools: [] });
    const body = bodyOf(f.calls[0]);
    expect(body).not.toHaveProperty("tools");
    expect(body).not.toHaveProperty("tool_choice");
    expect(body).not.toHaveProperty("toolConfig");
    expect(reply).toEqual({ kind: "text", text: "Hi" });
  });
});

describe("replies", () => {
  it.each(PROVIDERS)("%s: reads one tool call", async (id) => {
    const reply = await LLM_PROVIDERS[id](input(fakeFetch(200, CALL_REPLY[id]).fetch));
    expect(reply).toEqual<BrainReply>({ kind: "call", name: "open_app", args: { app: "Spotify" } });
  });

  it.each(PROVIDERS)("%s: a text reply is not a call and keeps its words", async (id) => {
    expect(await LLM_PROVIDERS[id](input(fakeFetch(200, TEXT_REPLY[id]).fetch))).toEqual({
      kind: "text",
      text: "Hi",
    });
  });

  it.each(PROVIDERS)("%s: sends earlier turns before the sentence", async (id) => {
    const f = fakeFetch(200, TEXT_REPLY[id]);
    await LLM_PROVIDERS[id]({
      ...input(f.fetch),
      history: [
        { role: "user", text: "earlier question" },
        { role: "assistant", text: "earlier answer" },
      ],
    });
    const sent = f.calls[0]?.body ?? "";
    expect(sent.indexOf("earlier question")).toBeGreaterThan(-1);
    expect(sent.indexOf("earlier answer")).toBeGreaterThan(sent.indexOf("earlier question"));
    expect(sent.indexOf("open spotify please")).toBeGreaterThan(sent.indexOf("earlier answer"));
  });

  it.each(PROVIDERS)("%s: several calls are refused", async (id) => {
    expect(await LLM_PROVIDERS[id](input(fakeFetch(200, TWO_CALLS[id]).fetch))).toEqual({
      kind: "many",
    });
  });

  it.each(PROVIDERS)("%s: a reply of the wrong shape is a failure, not a crash", async (id) => {
    expect(await LLM_PROVIDERS[id](input(fakeFetch(200, { nonsense: true }).fetch))).toEqual({
      kind: "text",
      text: "",
    });
    expect(await LLM_PROVIDERS[id](input(fakeFetch(200, "just a string").fetch))).toEqual({
      kind: "text",
      text: "",
    });
  });

  it("OpenAI: arguments that are not JSON are a failure", async () => {
    const body = { output: [{ type: "function_call", name: "open_app", arguments: "{app: oops" }] };
    expect(await LLM_PROVIDERS.openai(input(fakeFetch(200, body).fetch))).toEqual({
      kind: "error",
      error: "failed",
    });
  });

  it("Anthropic: a refusal is a text reply", async () => {
    const body = { stop_reason: "refusal", content: [] };
    expect(await LLM_PROVIDERS.anthropic(input(fakeFetch(200, body).fetch))).toEqual({
      kind: "text",
      text: "",
    });
  });
});

describe("errors", () => {
  it.each(PROVIDERS)("%s: maps HTTP statuses to plain kinds", async (id) => {
    const at = async (status: number) =>
      LLM_PROVIDERS[id](input(fakeFetch(status, { error: { message: "nope" } }).fetch));
    expect(await at(401)).toEqual({ kind: "error", error: "auth" });
    expect(await at(403)).toEqual({ kind: "error", error: "auth" });
    expect(await at(429)).toEqual({ kind: "error", error: "busy" });
    expect(await at(500)).toEqual({ kind: "error", error: "failed" });
  });

  it("Ollama: a 404 means the model isn't downloaded", async () => {
    const reply = await LLM_PROVIDERS.ollama(
      input(fakeFetch(404, { error: "model not found" }).fetch),
    );
    expect(reply).toEqual({ kind: "error", error: "missing-model" });
  });

  it.each(PROVIDERS)("%s: a network failure or timeout is 'unreachable'", async (id) => {
    const failing = (() => Promise.reject(new TypeError("fetch failed"))) as typeof fetch;
    expect(await LLM_PROVIDERS[id](input(failing))).toEqual({
      kind: "error",
      error: "unreachable",
    });
  });

  it.each(PROVIDERS)("%s: never logs the key, even when the provider echoes it", async (id) => {
    const logged: string[] = [];
    const record = (...args: unknown[]) => {
      logged.push(
        args
          .map((a) => (a instanceof Error ? `${a.message} ${String(a.stack)}` : String(a)))
          .join(" "),
      );
    };
    vi.spyOn(console, "error").mockImplementation(record);
    vi.spyOn(console, "warn").mockImplementation(record);
    vi.spyOn(console, "log").mockImplementation(record);
    const echo = { error: { message: `Incorrect API key provided: ${KEY}` } };
    const reply = await LLM_PROVIDERS[id](input(fakeFetch(401, echo).fetch));
    const rejecting = (() => Promise.reject(new Error(`boom ${KEY}`))) as typeof fetch;
    const reply2 = await LLM_PROVIDERS[id](input(rejecting));
    expect(JSON.stringify([reply, reply2, logged])).not.toContain(KEY);
  });
});

describe("review fixes", () => {
  it.each(PROVIDERS)("%s: a timeout says 'slow', not 'unreachable'", async (id) => {
    const controller = new AbortController();
    const hanging = ((_url: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation timed out.", "TimeoutError"));
        });
      })) as typeof fetch;
    const pending = LLM_PROVIDERS[id]({ ...input(hanging), signal: controller.signal });
    controller.abort();
    expect(await pending).toEqual({ kind: "error", error: "slow" });
  });

  it("Gemini: a 400 for an invalid key is an auth problem", async () => {
    const bad = {
      error: { code: 400, status: "INVALID_ARGUMENT", details: [{ reason: "API_KEY_INVALID" }] },
    };
    expect(await LLM_PROVIDERS.gemini(input(fakeFetch(400, bad).fetch))).toEqual({
      kind: "error",
      error: "auth",
    });
    const other = { error: { code: 400, status: "INVALID_ARGUMENT", message: "bad schema" } };
    expect(await LLM_PROVIDERS.gemini(input(fakeFetch(400, other).fetch))).toEqual({
      kind: "error",
      error: "failed",
    });
  });

  it("a cut-off answer is a failure, not 'no skill fits'", async () => {
    const cut = async (id: BrainProvider, body: unknown) =>
      LLM_PROVIDERS[id](input(fakeFetch(200, body).fetch));
    const failure = { kind: "error", error: "failed" };
    expect(await cut("anthropic", { stop_reason: "max_tokens", content: [] })).toEqual(failure);
    expect(await cut("anthropic", { stop_reason: "pause_turn", content: [] })).toEqual(failure);
    expect(await cut("openai", { status: "incomplete", output: [] })).toEqual(failure);
    expect(
      await cut("gemini", { candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [] } }] }),
    ).toEqual(failure);
  });
});
