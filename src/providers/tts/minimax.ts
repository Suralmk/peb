import { isRecord } from "../../shared/validate";
import { ttsStatusError } from "./http";
import type { TtsError, TtsProvider } from "./types";

export const MINIMAX_MODEL = "speech-2.8-turbo";
export const MINIMAX_VOICE = "English_Graceful_Lady";
export const MINIMAX_URL = "https://api.minimax.io/v1/t2a_v2";

// MiniMax answers HTTP 200 with its own status code in base_resp.
export function minimaxError(code: number): TtsError {
  if (code === 1004 || code === 2049) return "auth";
  if (code === 1008 || code === 2053 || code === 2056) return "credit";
  if (code === 1002 || code === 1039 || code === 2064) return "busy";
  if (code === 1001) return "slow";
  return "failed";
}

const hexToBytes = (hex: string): Uint8Array | undefined => {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return undefined;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

// MiniMax T2A v2 (international host) with the user's key as a bearer token. Only the line Peb
// says is sent. The audio comes back hex-encoded in JSON, as MP3.
export const minimaxVoice: TtsProvider = async ({ text, key, fetch, signal }) => {
  let response: Response;
  try {
    response = await fetch(MINIMAX_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: MINIMAX_MODEL,
        text,
        stream: false,
        output_format: "hex",
        language_boost: "English",
        voice_setting: { voice_id: MINIMAX_VOICE, speed: 1, vol: 1, pitch: 0 },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: "mp3", channel: 1 },
      }),
      signal,
    });
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "unreachable" };
  }
  if (!response.ok) {
    console.error(`MiniMax voice request failed with status ${String(response.status)}`);
    return { kind: "error", error: ttsStatusError(response.status) };
  }
  try {
    const body: unknown = await response.json();
    const base = isRecord(body) && isRecord(body["base_resp"]) ? body["base_resp"] : {};
    const code = base["status_code"];
    if (typeof code === "number" && code !== 0) {
      console.error(`MiniMax voice request failed with code ${String(code)}`);
      return { kind: "error", error: minimaxError(code) };
    }
    const data = isRecord(body) && isRecord(body["data"]) ? body["data"] : {};
    const audio = typeof data["audio"] === "string" ? hexToBytes(data["audio"]) : undefined;
    return audio === undefined ? { kind: "error", error: "failed" } : { kind: "audio", audio };
  } catch {
    return { kind: "error", error: signal.aborted ? "slow" : "failed" };
  }
};
