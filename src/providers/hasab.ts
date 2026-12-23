import { isRecord } from "../shared/validate";

// Hasab AI (developer.hasab.ai) with the user's key. Live ears and the voice both start with one
// HTTPS request that carries the key and returns a one-time WebSocket URL; the socket itself never
// sees the key.
export const HASAB_API = "https://api.hasab.ai/api/v1";
const HASAB_SOCKET_HOST = "api.hasab.ai";

export type HasabStart =
  | { ok: true; url: string }
  | { ok: false; error: "auth" | "credit" | "busy" | "unreachable" | "slow" | "failed" };

export const hasabStatusError = (status: number): Exclude<HasabStart, { ok: true }>["error"] => {
  if (status === 401 || status === 403) return "auth";
  if (status === 402) return "credit";
  if (status === 429) return "busy";
  if (status === 502 || status === 503) return "unreachable";
  return "failed";
};

// Only Hasab's own secure address is opened, whatever the answer says.
const isHasabSocket = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "wss:" && url.host === HASAB_SOCKET_HOST;
  } catch {
    return false;
  }
};

export async function startHasabStream(o: {
  fetch: typeof fetch;
  path: "/audio/transcribe/stream" | "/tts/stream";
  key: string;
  body: Record<string, unknown>;
  signal: AbortSignal;
}): Promise<HasabStart> {
  const lost = (): HasabStart => ({ ok: false, error: o.signal.aborted ? "slow" : "unreachable" });
  let response: Response;
  try {
    response = await o.fetch(`${HASAB_API}${o.path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${o.key}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(o.body),
      signal: o.signal,
    });
  } catch {
    return lost();
  }
  if (!response.ok) {
    // The status only: response bodies never reach logs.
    console.error(`Hasab request failed with status ${String(response.status)}`);
    return { ok: false, error: hasabStatusError(response.status) };
  }
  try {
    const reply: unknown = await response.json();
    const url = isRecord(reply) ? reply["websocket_url"] : undefined;
    return isHasabSocket(url) ? { ok: true, url } : { ok: false, error: "failed" };
  } catch {
    return o.signal.aborted ? lost() : { ok: false, error: "failed" };
  }
}
