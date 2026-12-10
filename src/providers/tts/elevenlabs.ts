import { isRecord } from "../../shared/validate";
import { fetchAudio, ttsStatusError } from "./http";
import type { TtsProvider } from "./types";

export const ELEVENLABS_MODEL = "eleven_flash_v2_5";
export const ELEVENLABS_URL = "https://api.elevenlabs.io";

// The first premade voice in the user's ElevenLabs library. Peb doesn't ship a voice id: the docs
// don't promise any one id to every account, so it asks once and remembers it until Peb quits.
async function premadeVoice(
  f: typeof fetch,
  key: string,
  signal: AbortSignal,
): Promise<{ id: string } | { error: ReturnType<typeof ttsStatusError> | "unreachable" | "slow" }> {
  let response: Response;
  try {
    response = await f(`${ELEVENLABS_URL}/v2/voices?category=premade&page_size=10`, {
      headers: { "xi-api-key": key },
      signal,
    });
  } catch {
    return { error: signal.aborted ? "slow" : "unreachable" };
  }
  if (!response.ok) {
    console.error(`ElevenLabs voices request failed with status ${String(response.status)}`);
    return { error: ttsStatusError(response.status) };
  }
  try {
    const body: unknown = await response.json();
    const voices = isRecord(body) && Array.isArray(body["voices"]) ? body["voices"] : [];
    const first: unknown = voices.find((v) => isRecord(v) && typeof v["voice_id"] === "string");
    const id = isRecord(first) ? first["voice_id"] : undefined;
    return typeof id === "string" && /^[A-Za-z0-9]{1,64}$/.test(id) ? { id } : { error: "failed" };
  } catch {
    return { error: "failed" };
  }
}

// ElevenLabs text to speech with the user's key (in a header). Only the line Peb says is sent.
export function createElevenLabsVoice(): TtsProvider {
  let voice: { key: string; id: string } | undefined;
  return async ({ text, key, fetch, signal }) => {
    if (voice?.key !== key) {
      const found = await premadeVoice(fetch, key, signal);
      if ("error" in found) return { kind: "error", error: found.error };
      voice = { key, id: found.id };
    }
    return fetchAudio(
      fetch,
      `${ELEVENLABS_URL}/v1/text-to-speech/${voice.id}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": key, "content-type": "application/json" },
        body: JSON.stringify({ text, model_id: ELEVENLABS_MODEL }),
      },
      signal,
      "ElevenLabs",
    );
  };
}
