import type { SavedRequest } from "../shared/memory";
import type { OrbState } from "../shared/orb";
import { BRAIN_PROVIDER_NAMES, type BrainProvider } from "../shared/settings";
import { matchPhrase } from "../skills/matcher";
import { OLLAMA_MODEL } from "../providers/llm/ollama";
import { isRecord } from "../shared/validate";
import { failed, type SkillResult } from "../skills/skill";
import type { ChatTurn } from "../providers/llm/types";
import type { Answer } from "../shared/answer";
import { cleanReply } from "../shared/reply";
import type { BrainChoice } from "./brain";

export const NOT_UNDERSTOOD = `I can't understand that yet. Try "open Downloads" or "search YouTube for lo-fi".`;

function brainProblem(choice: BrainChoice, provider: BrainProvider): string {
  const name = BRAIN_PROVIDER_NAMES[provider];
  if (choice.kind !== "error") return NOT_UNDERSTOOD;
  switch (choice.error) {
    case "auth":
      return `Your ${name} key didn't work. You can change it in Settings.`;
    case "busy":
      return `${name} is busy right now. Try again in a moment.`;
    case "missing-model":
      return `Ollama needs the ${OLLAMA_MODEL} model first. Download it in Ollama, then try again.`;
    case "unreachable":
      return provider === "ollama"
        ? "I couldn't reach Ollama. Make sure it's running, then try again."
        : `I couldn't reach ${name}. Check your connection and try again.`;
    case "slow":
      return provider === "ollama"
        ? "Ollama took too long to answer. It may still be starting up, so try again in a moment."
        : `${name} took too long to answer. Try again.`;
    case "failed":
      return `${name} didn't give me an answer I can use. Try again.`;
  }
}

// One typed or spoken request: the brain picks a skill; the phrase matcher steps in when no
// brain is set up or it can't help. Whatever is chosen goes through the skill engine (`run`).
// A skill sets the orb itself (done or idle). After a reply or a refusal the orb is left
// `working`: the caller settles it, to `speaking` while Peb says the answer or to idle.
export function createAssistant(o: {
  brain: { choose: (text: string, history?: readonly ChatTurn[]) => Promise<BrainChoice> };
  provider: () => BrainProvider;
  folderNames: () => readonly string[];
  run: (request: unknown) => Promise<SkillResult>;
  setOrb: (state: OrbState) => void;
  // Learned shortcuts (phase 7): recalled before the brain, recorded after it gets one right.
  learner?: {
    recall: (text: string) => SavedRequest | undefined;
    record: (text: string, request: SavedRequest, message: string) => void;
  };
}): { ask: (text: string, history?: readonly ChatTurn[]) => Promise<Answer> } {
  const answer = (message: string): SkillResult => failed(message);

  return {
    ask: async (text, history = []) => {
      o.setOrb("working");
      const shortcut = o.learner?.recall(text);
      if (shortcut !== undefined) return o.run(shortcut);

      const choice = await o.brain.choose(text, history);
      if (choice.kind === "request") {
        const result = await o.run(choice.request);
        const { skill, params } = choice.request;
        // Only a request the engine accepted and ran is worth remembering.
        if (result.ok && isRecord(params))
          o.learner?.record(text, { skill, params }, result.message);
        return result;
      }
      if (choice.kind === "text") {
        // No skill fits: the brain's own short answer, cleaned, is Peb's reply.
        const words = cleanReply(choice.text);
        if (words === "")
          return answer("I can't do that yet. You can see what I can do in Skills.");
        return { ok: true, message: words, reply: true };
      }
      if (choice.kind === "many") return answer("I can only do one thing at a time for now.");

      const fallback = matchPhrase(text, o.folderNames());
      if (fallback !== undefined) return o.run(fallback);
      return answer(brainProblem(choice, o.provider()));
    },
  };
}
