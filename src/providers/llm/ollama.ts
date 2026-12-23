import { isRecord } from "../../shared/validate";
import { arrayOf, defaultStatusError, joinText, oneCall, postJson } from "./http";
import { systemPrompt, type LlmProvider } from "./types";

// The 4B model: small enough for an ordinary laptop (about 2.5 GB), good enough to pick one tool.
export const OLLAMA_MODEL = "qwen3:4b";
export const OLLAMA_URL = "http://127.0.0.1:11434/api/chat";

// Ollama on this computer. Nothing leaves the machine; no key.
export const ollama: LlmProvider = async ({
  text,
  history = [],
  context,
  languageRule,
  tools,
  fetch,
  signal,
}) => {
  const result = await postJson(
    fetch,
    OLLAMA_URL,
    {},
    {
      model: OLLAMA_MODEL,
      stream: false,
      // Picking one tool needs no reasoning step; thinking only makes a local model slower.
      think: false,
      messages: [
        { role: "system", content: systemPrompt(context, languageRule) },
        ...history.map((turn) => ({ role: turn.role, content: turn.text })),
        { role: "user", content: text },
      ],
      ...(tools.length === 0
        ? {}
        : {
            tools: tools.map((t) => ({
              type: "function",
              function: { name: t.name, description: t.description, parameters: t.parameters },
            })),
          }),
    },
    signal,
    (status) => (status === 404 ? "missing-model" : defaultStatusError(status)),
  );
  if (!result.ok) return { kind: "error", error: result.error };

  const body = isRecord(result.body) ? result.body : {};
  const message = isRecord(body["message"]) ? body["message"] : {};
  const calls = arrayOf(message["tool_calls"])
    .map((c) => (isRecord(c) ? c["function"] : undefined))
    .filter((fn): fn is Record<string, unknown> => isRecord(fn))
    .map((fn) => ({ name: fn["name"], args: fn["arguments"] }));
  return oneCall(calls, joinText([message["content"]]));
};
