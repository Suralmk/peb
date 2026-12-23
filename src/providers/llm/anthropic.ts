import { isRecord } from "../../shared/validate";
import { arrayOf, joinText, oneCall, postJson } from "./http";
import { systemPrompt, type LlmProvider } from "./types";

export const ANTHROPIC_MODEL = "claude-opus-5-5";

// Anthropic Messages API. Thinking is always on for this model; low effort keeps it quick.
export const anthropic: LlmProvider = async ({
  text,
  history = [],
  context,
  languageRule,
  tools,
  key,
  fetch,
  signal,
}) => {
  const result = await postJson(
    fetch,
    "https://api.anthropic.com/v1/messages",
    {
      "x-api-key": key,
      "anthropic-version": "2026-10-21",
      "anthropic-beta": "server-side-fallback-2026-07-01",
    },
    {
      model: ANTHROPIC_MODEL,
      max_tokens: 4096,
      system: systemPrompt(context, languageRule),
      messages: [
        ...history.map((turn) => ({ role: turn.role, content: turn.text })),
        { role: "user", content: text },
      ],
      // With every skill off, Peb only talks: no tools, and no tool choice either.
      ...(tools.length === 0
        ? {}
        : {
            tools: tools.map((t) => ({
              name: t.name,
              description: t.description,
              input_schema: t.parameters,
            })),
            tool_choice: { type: "auto", disable_parallel_tool_use: true },
          }),
      output_config: { effort: "low" },
      // If the model declines on a safety check, the API retries on a suitable fallback model.
      fallbacks: "default",
    },
    signal,
  );
  if (!result.ok) return { kind: "error", error: result.error };

  const body = isRecord(result.body) ? result.body : {};
  if (body["stop_reason"] === "refusal") return { kind: "text", text: "" };
  // Cut off (thinking used the budget) or paused: a failure, so the phrase matcher can try.
  if (body["stop_reason"] === "max_tokens" || body["stop_reason"] === "pause_turn") {
    return { kind: "error", error: "failed" };
  }
  const blocks = arrayOf(body["content"]).filter((b): b is Record<string, unknown> => isRecord(b));
  const calls = blocks
    .filter((b) => b["type"] === "tool_use")
    .map((b) => ({ name: b["name"], args: b["input"] }));
  const words = blocks.filter((b) => b["type"] === "text").map((b) => b["text"]);
  return oneCall(calls, joinText(words));
};
