import type { TtsError, TtsReply } from "./types";

export const ttsStatusError = (status: number): TtsError =>
  status === 401 || status === 403
    ? "auth"
    : status === 402
      ? "credit"
      : status === 429
        ? "busy"
        : "failed";

// Sends one request and reads the audio bytes back. Failures carry a kind only: response bodies
// and headers never reach logs or messages.
export async function fetchAudio(
  f: typeof fetch,
  url: string,
  init: RequestInit,
  signal: AbortSignal,
  name: string,
): Promise<TtsReply> {
  let response: Response;
  try {
    response = await f(url, { ...init, signal });
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "unreachable" };
  }
  if (!response.ok) {
    console.error(`${name} voice request failed with status ${String(response.status)}`);
    return { kind: "error", error: ttsStatusError(response.status) };
  }
  try {
    const audio = new Uint8Array(await response.arrayBuffer());
    return audio.length > 0 ? { kind: "audio", audio } : { kind: "error", error: "failed" };
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "failed" };
  }
}
