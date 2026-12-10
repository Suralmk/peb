import { isAnswer, type Answer } from "./answer";

// One exchange on Home or by voice: what you said and what Peb answered.
export type Exchange = { at: string; you: string; peb: Answer };

const MAX_YOU_CHARS = 500;

export function isExchange(value: unknown): value is Exchange {
  if (typeof value !== "object" || value === null) return false;
  const { at, you, peb } = value as Record<string, unknown>;
  return (
    typeof at === "string" &&
    typeof you === "string" &&
    you.length <= MAX_YOU_CHARS &&
    isAnswer(peb)
  );
}
