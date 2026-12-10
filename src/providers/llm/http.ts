import type { BrainError, BrainReply } from "./types";

export type PostResult = { ok: true; body: unknown } | { ok: false; error: BrainError };

// POSTs JSON and reads JSON back. Failures carry a kind only: response bodies (some providers echo
// part of the key) and headers never reach logs or messages.
export async function postJson(
  f: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal: AbortSignal,
  // Maps a failed status to a kind. The body text is for matching only; it is never logged.
  statusError: (status: number, bodyText: string) => BrainError = defaultStatusError,
): Promise<PostResult> {
  let response: Response;
  try {
    response = await f(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    // The time limit aborts the request; that is "slow", not "can't reach".
    return { ok: false, error: signal.aborted ? "slow" : "unreachable" };
  }
  if (!response.ok) {
    console.error(`Brain request failed with status ${String(response.status)}`);
    let bodyText = "";
    try {
      bodyText = await response.text();
    } catch {
      // Unreadable body: the status alone decides.
    }
    return { ok: false, error: statusError(response.status, bodyText) };
  }
  try {
    const parsed: unknown = await response.json();
    return { ok: true, body: parsed };
  } catch {
    return { ok: false, error: signal.aborted ? "slow" : "failed" };
  }
}

export function defaultStatusError(status: number): BrainError {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "busy";
  return "failed";
}

// Turns a list of calls into one reply: none → the model's words, one → call, more → many.
export function oneCall(calls: readonly { name: unknown; args: unknown }[], text = ""): BrainReply {
  if (calls.length > 1) return { kind: "many" };
  const [call] = calls;
  if (call === undefined || typeof call.name !== "string") return { kind: "text", text };
  return { kind: "call", name: call.name, args: call.args };
}

// The text parts of a reply, joined. Anything that isn't a string is skipped.
export const joinText = (parts: readonly unknown[]): string =>
  parts
    .filter((p): p is string => typeof p === "string")
    .join(" ")
    .trim();

export const arrayOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
