import { isRecord } from "../../shared/validate";
import { arrayOf, defaultStatusError, joinText, oneCall, postJson } from "./http";
import { systemPrompt, type LlmProvider } from "./types";

// The light model: picking one tool needs speed more than depth.
export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// Gemini generateContent. The key goes in a header, never in the URL.
export const gemini: LlmProvider = async ({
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
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    { "x-goog-api-key": key },
    {
      systemInstruction: { parts: [{ text: systemPrompt(context, languageRule) }] },
      contents: [
        ...history.map((turn) => ({
          role: turn.role === "assistant" ? "model" : "user",
          parts: [{ text: turn.text }],
        })),
        { role: "user", parts: [{ text }] },
      ],
      // With every skill off, Peb only talks: no tools, and no tool settings either.
      ...(tools.length === 0
        ? {}
        : {
            tools: [
              {
                functionDeclarations: tools.map((t) => ({
                  name: t.name,
                  description: t.description,
                  parametersJsonSchema: t.parameters,
                })),
              },
            ],
            toolConfig: { functionCallingConfig: { mode: "AUTO" } },
          }),
    },
    signal,
    // Google answers an invalid key with 400 and the reason API_KEY_INVALID.
    (status, bodyText) =>
      status === 400 && bodyText.includes("API_KEY_INVALID") ? "auth" : defaultStatusError(status),
  );
  if (!result.ok) return { kind: "error", error: result.error };

  const body = isRecord(result.body) ? result.body : {};
  const [candidate] = arrayOf(body["candidates"]);
  // Cut off before finishing: a failure, so the phrase matcher can try.
  if (isRecord(candidate) && candidate["finishReason"] === "MAX_TOKENS") {
    return { kind: "error", error: "failed" };
  }
  const content = isRecord(candidate) ? candidate["content"] : undefined;
  const parts = isRecord(content) ? arrayOf(content["parts"]) : [];
  const calls = parts
    .map((p) => (isRecord(p) ? p["functionCall"] : undefined))
    .filter((c): c is Record<string, unknown> => isRecord(c))
    .map((c) => ({ name: c["name"], args: c["args"] }));
  // Thought summaries are not part of the answer.
  const words = parts.map((p) => (isRecord(p) && p["thought"] !== true ? p["text"] : undefined));
  return oneCall(calls, joinText(words));
};
