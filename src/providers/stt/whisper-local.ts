import type { SttProvider } from "./types";

// What Whisper says when there is no speech at all (it was trained on subtitles).
const SILENCE_FILLERS = new Set(["you", "thank you", "thanks for watching", "bye"]);

// Whisper marks sounds that aren't words: [BLANK_AUDIO], (keyboard clicking), *music*.
export function cleanTranscript(text: string): string {
  const cleaned = text
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const bare = cleaned
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .trim();
  return SILENCE_FILLERS.has(bare) ? "" : cleaned;
}

// whisper.cpp's server on this computer (127.0.0.1). Nothing leaves the machine.
export function createWhisperLocal(baseUrl: string): SttProvider {
  return async ({ wav, fetch, signal }) => {
    const form = new FormData();
    // Copied into a plain ArrayBuffer-backed array, which Blob accepts on every runtime.
    form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "speech.wav");
    form.append("response_format", "json");
    form.append("temperature", "0");

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/inference`, { method: "POST", body: form, signal });
    } catch {
      return { kind: "error", error: signal.aborted ? "slow" : "unreachable" };
    }
    if (!response.ok) {
      console.error(`Whisper request failed with status ${String(response.status)}`);
      return { kind: "error", error: "failed" };
    }
    try {
      const body: unknown = await response.json();
      const text =
        typeof body === "object" && body !== null ? (body as { text?: unknown }).text : undefined;
      if (typeof text !== "string") return { kind: "error", error: "failed" };
      return { kind: "text", text: cleanTranscript(text) };
    } catch {
      return { kind: "error", error: signal.aborted ? "slow" : "failed" };
    }
  };
}
