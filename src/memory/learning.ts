import { MAX_LEARNED_LABEL, type LearnedItem, type SavedRequest } from "../shared/memory";

// Learned shortcuts (phase 7): when the same sentence leads to the same successful request twice,
// Peb remembers it, and from then on runs it without asking the brain. Counts live in memory
// (RAM) only; what is learned is saved in memory.json and shown in the Memory tab.

export const MAX_LEARNED = 100;
const LEARN_AFTER = 2;

export function normalizePhrase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const sameRequest = (a: SavedRequest, b: SavedRequest): boolean =>
  a.skill === b.skill && JSON.stringify(a.params) === JSON.stringify(b.params);

export function createLearner(o: {
  learned: () => readonly LearnedItem[];
  save: (learned: LearnedItem[]) => void;
  enabled: () => boolean;
}): {
  recall: (text: string) => SavedRequest | undefined;
  record: (text: string, request: SavedRequest, message: string) => void;
} {
  const counts = new Map<string, { request: SavedRequest; count: number }>();

  return {
    recall: (text) => {
      if (!o.enabled()) return undefined;
      const phrase = normalizePhrase(text);
      return o.learned().find((item) => item.label === phrase && item.request !== undefined)
        ?.request;
    },

    record: (text, request, message) => {
      if (!o.enabled()) {
        counts.clear();
        return;
      }
      const phrase = normalizePhrase(text);
      if (phrase === "" || phrase.length > MAX_LEARNED_LABEL) return;
      if (o.learned().some((item) => item.label === phrase)) return;

      const seen = counts.get(phrase);
      const count = seen !== undefined && sameRequest(seen.request, request) ? seen.count + 1 : 1;
      if (count < LEARN_AFTER) {
        counts.set(phrase, { request, count });
        return;
      }
      counts.delete(phrase);
      const next = [...o.learned(), { label: phrase, value: message.slice(0, 200), request }];
      o.save(next.slice(-MAX_LEARNED));
    },
  };
}
