// What Peb says back to one request, typed or spoken. A skill's result line, or (reply: true) the
// brain's own short answer when no skill fits.
export type Answer = { ok: boolean; message: string; reply?: true };

export const MAX_ANSWER_CHARS = 500;

export function isAnswer(value: unknown): value is Answer {
  if (typeof value !== "object" || value === null) return false;
  const { ok, message, reply } = value as Record<string, unknown>;
  return (
    typeof ok === "boolean" &&
    typeof message === "string" &&
    message.length <= MAX_ANSWER_CHARS &&
    (reply === undefined || reply === true)
  );
}
