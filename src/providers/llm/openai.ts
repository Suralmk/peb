import { isRecord } from "../../shared/validate";
import { arrayOf, joinText, oneCall, postJson } from "./http";
import { systemPrompt, type LlmProvider } from "./types";

export const OPENAI_MODEL = "gpt-6-luna";

// OpenAI Responses API. Nothing is stored on OpenAI's side (store: false).
export const openai: LlmProvider = async ({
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
    "https://api.openai.com/v1/responses",
    { authorization: `Bearer ${key}` },
    {
      model: OPENAI_MODEL,
      instructions: systemPrompt(context, languageRule),
      input: [
        ...history.map((turn) => ({ role: turn.role, content: turn.text })),
        { role: "user", content: text },
      ],
      // With every skill off, Peb only talks: no tools, and no tool choice either.
      ...(tools.length === 0
        ? {}
        : {
            tools: tools.map((t) => ({
              type: "function",
              name: t.name,
              description: t.description,
              parameters: t.parameters,
              // Strict mode needs every field required; Peb's engine checks the schema instead.
              strict: false,
            })),
            tool_choice: "auto",
            parallel_tool_calls: false,
          }),
      store: false,
    },
    signal,
  );
  if (!result.ok) return { kind: "error", error: result.error };

  const body = isRecord(result.body) ? result.body : {};
  // Cut off before finishing: a failure, so the phrase matcher can try.
  if (body["status"] === "incomplete") return { kind: "error", error: "failed" };
  const calls = arrayOf(body["output"]).filter(
    (item): item is Record<string, unknown> => isRecord(item) && item["type"] === "function_call",
  );
  const parsed: { name: unknown; args: unknown }[] = [];
  for (const call of calls) {
    const raw = call["arguments"];
    try {
      parsed.push({
        name: call["name"],
        args: typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw,
      });
    } catch {
      return { kind: "error", error: "failed" };
    }
  }
  const words = arrayOf(body["output"])
    .filter((item): item is Record<string, unknown> => isRecord(item) && item["type"] === "message")
    .flatMap((item) => arrayOf(item["content"]))
    .map((part) => (isRecord(part) && part["type"] === "output_text" ? part["text"] : undefined));
  return oneCall(parsed, joinText(words));
};
