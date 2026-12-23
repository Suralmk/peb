import { ttsStatusError } from "./http";
import { firstThenRest, pcmPieces, readBody } from "./pcm";
import type { TtsProvider } from "./types";

export const DEEPGRAM_VOICE = "aura-2-thalia-en";
export const DEEPGRAM_SPEAK_URL = "https://api.deepgram.com/v1/speak";
const SAMPLE_RATE = 24_000;

// Deepgram Aura-2 with the user's key (in a header, never in the URL). Only the line Peb says is
// sent. Raw samples instead of a file (since v0.3.2), so Peb starts speaking when the first ones
// arrive.
export const deepgramVoice: TtsProvider = async ({ text, key, fetch, signal }) => {
  const query = new URLSearchParams({
    model: DEEPGRAM_VOICE,
    encoding: "linear16",
    container: "none",
    sample_rate: String(SAMPLE_RATE),
  });
  let response: Response;
  try {
    response = await fetch(`${DEEPGRAM_SPEAK_URL}?${query.toString()}`, {
      method: "POST",
      headers: { authorization: `Token ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "unreachable" };
  }
  if (!response.ok || response.body === null) {
    console.error(`Deepgram voice request failed with status ${String(response.status)}`);
    return { kind: "error", error: ttsStatusError(response.status) };
  }
  try {
    const pieces = await firstThenRest(pcmPieces(readBody(response.body), SAMPLE_RATE));
    return pieces === undefined
      ? { kind: "error", error: "failed" }
      : { kind: "stream", sampleRate: SAMPLE_RATE, pieces };
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "failed" };
  }
};
