import type { ChatTurn } from "../providers/llm/types";
import type { Answer } from "../shared/answer";
import type { Exchange } from "../shared/conversation";

// The exchanges Home shows. Kept in memory only, never on disk: it is gone when Peb quits.
export const MAX_EXCHANGES = 20;
// How many recent exchanges go to the brain with a new sentence, so a follow-up makes sense.
export const HISTORY_EXCHANGES = 3;

export function createConversation(now: () => Date = () => new Date()) {
  let exchanges: Exchange[] = [];
  return {
    add: (you: string, peb: Answer): void => {
      exchanges = [...exchanges, { at: now().toISOString(), you, peb }].slice(-MAX_EXCHANGES);
    },
    list: (): Exchange[] => [...exchanges],
    history: (): ChatTurn[] =>
      exchanges.slice(-HISTORY_EXCHANGES).flatMap((e): ChatTurn[] => [
        { role: "user", text: e.you },
        { role: "assistant", text: e.peb.message },
      ]),
    clear: (): void => {
      exchanges = [];
    },
  };
}
