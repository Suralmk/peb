import { LLM_PROVIDERS } from "../providers/llm/providers";
import type { BrainError, ChatTurn, LlmProvider, ToolSpec } from "../providers/llm/types";
import type { BrainProvider } from "../shared/settings";
import type { AnySkill } from "../skills/skill";

export const BRAIN_TIMEOUT_MS = 15_000;
// A local model may first have to load into memory.
const OLLAMA_TIMEOUT_MS = 45_000;

export const brainTimeoutFor = (provider: BrainProvider): number =>
  provider === "ollama" ? OLLAMA_TIMEOUT_MS : BRAIN_TIMEOUT_MS;

export type BrainChoice =
  | { kind: "request"; request: { skill: string; params: unknown } }
  // The model's own words, not yet cleaned; empty when it gave none.
  | { kind: "text"; text: string }
  | { kind: "many" }
  | { kind: "not-set-up" }
  | { kind: "error"; error: BrainError };

const toolName = (skill: string): string => skill.replaceAll("-", "_");

function toolFor(skill: AnySkill): ToolSpec {
  const examples = skill.examples.map((e) => `"${e}"`).join("; ");
  return {
    name: toolName(skill.name),
    description: `${skill.description} Examples: ${examples}.`,
    parameters: skill.params.jsonSchema(),
  };
}

// Asks the chosen LLM which ONE enabled skill fits the sentence, or for a short answer in words.
// Sent: the sentence, the recent turns of this conversation, the enabled skills, and what Memory
// holds about the user (`context`, see src/memory/context.ts). The answer is untrusted: it goes
// to the skill engine, which checks it.
export function createBrain(o: {
  provider: () => BrainProvider;
  keyFor: (provider: Exclude<BrainProvider, "ollama">) => string | undefined;
  // The skills the user has switched on.
  skills: () => readonly AnySkill[];
  // What the brain may know about the user, read fresh for each request.
  context?: () => string;
  // Which language to answer in (src/shared/hasab.ts).
  languageRule?: () => string;
  fetch: typeof fetch;
  llm?: Record<BrainProvider, LlmProvider>;
  timeoutMs?: number;
}): { choose: (text: string, history?: readonly ChatTurn[]) => Promise<BrainChoice> } {
  const llm = o.llm ?? LLM_PROVIDERS;
  return {
    choose: async (text, history = []) => {
      const provider = o.provider();
      // Read per request from the encrypted store; never kept or logged.
      const key = provider === "ollama" ? "" : o.keyFor(provider);
      if (key === undefined || (provider !== "ollama" && key === "")) return { kind: "not-set-up" };

      // With every skill off Peb still talks; it just has no tools to offer.
      const skills = o.skills();
      const byTool = new Map(skills.map((s) => [toolName(s.name), s.name]));

      const languageRule = o.languageRule?.();
      const reply = await llm[provider]({
        text,
        history,
        ...(o.context === undefined ? {} : { context: o.context() }),
        ...(languageRule === undefined ? {} : { languageRule }),
        tools: skills.map(toolFor),
        key,
        fetch: o.fetch,
        signal: AbortSignal.timeout(o.timeoutMs ?? brainTimeoutFor(provider)),
      });
      if (reply.kind !== "call") return reply;
      // Unknown names pass through unchanged; the engine refuses them.
      const skill = byTool.get(reply.name) ?? reply.name;
      return { kind: "request", request: { skill, params: reply.args } };
    },
  };
}
