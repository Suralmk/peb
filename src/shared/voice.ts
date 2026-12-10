// Shared by the orb window (which records) and main (which sends audio to the ears).

// Whisper and the cloud ears all take 16 kHz mono speech.
export const SAMPLE_RATE = 16_000;

// The longest sentence Peb listens to.
export const MAX_SPEECH_MS = 10_000;

// Main tells the orb window when to open and close the microphone; the window answers with the
// audio or a problem. Checked on both sides, because a preload trusts nothing it receives.
// (Kept here, not in bridge.ts: both preloads importing bridge.ts makes the build split it into a
// shared chunk, and a sandboxed preload can't load a second file.)
export type CaptureCommand = "start" | "stop";
export type CaptureProblem = "no-speech" | "mic";
export const isCaptureCommand = (v: unknown): v is CaptureCommand => v === "start" || v === "stop";
export const isCaptureProblem = (v: unknown): v is CaptureProblem =>
  v === "no-speech" || v === "mic";

// One line for the orb window to play: an id (to report back when it ends) and a complete WAV or
// MP3 file. Checked on both sides.
export const MAX_SPEECH_BYTES = 8 * 1024 * 1024;
export type SpeechLine = { id: number; audio: ArrayBuffer };
export function isSpeechLine(value: unknown): value is SpeechLine {
  if (typeof value !== "object" || value === null) return false;
  const { id, audio } = value as Record<string, unknown>;
  return (
    typeof id === "number" &&
    Number.isSafeInteger(id) &&
    id > 0 &&
    audio instanceof ArrayBuffer &&
    audio.byteLength > 0 &&
    audio.byteLength <= MAX_SPEECH_BYTES
  );
}
export const isSpeechId = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;

// What the listening pill shows. `listening` adds the live waveform.
export type PillMode = "listening" | "words" | "message";
export type Pill = { mode: PillMode; text: string };

const PILL_MODES: readonly string[] = ["listening", "words", "message"];
const MAX_PILL_TEXT = 300;

export function isPill(value: unknown): value is Pill {
  if (typeof value !== "object" || value === null) return false;
  const { mode, text } = value as Record<string, unknown>;
  return (
    typeof mode === "string" &&
    PILL_MODES.includes(mode) &&
    typeof text === "string" &&
    text.length <= MAX_PILL_TEXT
  );
}
