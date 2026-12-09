import { isRecord } from "../../shared/validate";
import { arrayOf, oneCall, postJson } from "./http";
import { INSTRUCTIONS, type LlmProvider } from "./types";

export const GEMINI_MODEL = "gemini-3.6-flash";

// Gemini generateContent. The key goes in a header, never in the URL.
export const gemini: LlmProvider = async ({ text, tools, key, fetch, signal }) => {
  const result = await postJson(
    fetch,
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    { "x-goog-api-key": key },
    {
      systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
      contents: [{ role: "user", parts: [{ text }] }],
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
    },
    signal,
  );
  if (!result.ok) return { kind: "error", error: result.error };

  const body = isRecord(result.body) ? result.body : {};
  const [candidate] = arrayOf(body["candidates"]);
  const content = isRecord(candidate) ? candidate["content"] : undefined;
  const parts = isRecord(content) ? arrayOf(content["parts"]) : [];
  const calls = parts
    .map((p) => (isRecord(p) ? p["functionCall"] : undefined))
    .filter((c): c is Record<string, unknown> => isRecord(c))
    .map((c) => ({ name: c["name"], args: c["args"] }));
  return oneCall(calls);
};
