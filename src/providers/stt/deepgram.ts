import type { SttError, SttProvider } from "./types";

export const DEEPGRAM_MODEL = "nova-3";
export const DEEPGRAM_URL = "https://api.deepgram.com/v1/listen";

const statusError = (status: number): SttError =>
  status === 401 || status === 403 ? "auth" : status === 429 ? "busy" : "failed";

// Deepgram's pre-recorded API with the user's key (in a header, never in the URL). Only the
// recorded sentence is sent.
export const deepgram: SttProvider = async ({ wav, key, fetch, signal }) => {
  const query = new URLSearchParams({
    model: DEEPGRAM_MODEL,
    language: "en",
    smart_format: "true",
  });
  let response: Response;
  try {
    response = await fetch(`${DEEPGRAM_URL}?${query.toString()}`, {
      method: "POST",
      headers: { authorization: `Token ${key}`, "content-type": "audio/wav" },
      // A plain ArrayBuffer copy, which every fetch accepts as a body.
      body: new Uint8Array(wav).buffer,
      signal,
    });
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "unreachable" };
  }
  if (!response.ok) {
    // The status only: response bodies never reach logs.
    console.error(`Deepgram request failed with status ${String(response.status)}`);
    return { kind: "error", error: statusError(response.status) };
  }
  try {
    const body = (await response.json()) as {
      results?: { channels?: { alternatives?: { transcript?: unknown }[] }[] };
    };
    const transcript = body.results?.channels?.[0]?.alternatives?.[0]?.transcript;
    if (typeof transcript !== "string") return { kind: "error", error: "failed" };
    return { kind: "text", text: transcript.trim() };
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "failed" };
  }
};
