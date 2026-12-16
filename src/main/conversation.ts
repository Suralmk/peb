import type { ChatTurn } from "../providers/llm/types";
import type { Answer } from "../shared/answer";
import { isExchange, type Exchange } from "../shared/conversation";
import type { OrbState } from "../shared/orb";
import { fail, ok, type Result } from "../shared/result";
import { createJsonStore } from "./store/json-store";

// The exchanges Home shows and the brain remembers. Since v0.3.0 they are kept on this computer
// (conversation.json), so a conversation carries on after Peb restarts; "Forget everything" in
// Memory clears them.
export const MAX_EXCHANGES = 100;
// How many recent exchanges go to the brain with a new sentence, so the conversation flows.
export const HISTORY_EXCHANGES = 12;

export type ConversationStore = {
  get: () => Exchange[];
  set: (next: Exchange[]) => Result<Exchange[]>;
};

const validate = (value: unknown): Result<Exchange[]> =>
  Array.isArray(value) && value.length <= MAX_EXCHANGES && value.every(isExchange)
    ? ok(value)
    : fail("conversation must be a list of exchanges");

// The conversation file in Peb's user data folder.
export const conversationFile = (file: string): ConversationStore =>
  createJsonStore<Exchange[]>(file, [], validate);

// Kept in memory only (tests, or when there is no file).
export function memoryConversationStore(): ConversationStore {
  let exchanges: Exchange[] = [];
  return {
    get: () => exchanges,
    set: (next) => {
      exchanges = next;
      return ok(next);
    },
  };
}

export function createConversation(o: { now?: () => Date; store?: ConversationStore } = {}) {
  const now = o.now ?? (() => new Date());
  const store = o.store ?? memoryConversationStore();
  const save = (next: Exchange[]): void => {
    if (!store.set(next).ok) console.error("Peb could not save the conversation");
  };
  return {
    add: (you: string, peb: Answer): void => {
      save([...store.get(), { at: now().toISOString(), you, peb }].slice(-MAX_EXCHANGES));
    },
    list: (): Exchange[] => [...store.get()],
    history: (): ChatTurn[] =>
      store
        .get()
        .slice(-HISTORY_EXCHANGES)
        .flatMap((e): ChatTurn[] => [
          { role: "user", text: e.you },
          { role: "assistant", text: e.peb.message },
        ]),
    clear: (): void => {
      save([]);
    },
  };
}

export type Conversation = ReturnType<typeof createConversation>;

// One request, typed on Home or spoken: the assistant answers with the conversation so far, the
// exchange is kept, and Peb says its answer when a voice is chosen. While it speaks the orb stays
// awake (`say` wakes it at once); without a voice a request still `working` settles to idle.
export function createConverse(o: {
  ask: (text: string, history: readonly ChatTurn[]) => Promise<Answer>;
  conversation: Pick<Conversation, "add" | "history">;
  say: (text: string) => Promise<void>;
  orb: { get: () => OrbState; set: (state: OrbState) => void };
}) {
  let lastSpeech: Promise<void> = Promise.resolve();
  return {
    respond: async (text: string): Promise<Answer> => {
      const answer = await o.ask(text, o.conversation.history());
      o.conversation.add(text, answer);
      lastSpeech = o.say(answer.message).catch((error: unknown) => {
        console.error("Peb could not say its answer", error);
      });
      if (o.orb.get() === "working") o.orb.set("idle");
      return answer;
    },
    // Resolves when Peb has finished saying its last answer (at once when it said nothing).
    speechDone: (): Promise<void> => lastSpeech,
  };
}
