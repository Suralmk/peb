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

// One piece of a streamed line: raw 16-bit mono samples, played as they come. The last piece may
// be empty. Checked on both sides.
export type SpeechPiece = { id: number; sampleRate: number; audio: ArrayBuffer; last: boolean };
export function isSpeechPiece(value: unknown): value is SpeechPiece {
  if (typeof value !== "object" || value === null) return false;
  const { id, sampleRate, audio, last } = value as Record<string, unknown>;
  return (
    isSpeechId(id) &&
    typeof sampleRate === "number" &&
    sampleRate >= 8000 &&
    sampleRate <= 48000 &&
    typeof last === "boolean" &&
    audio instanceof ArrayBuffer &&
    audio.byteLength % 2 === 0 &&
    audio.byteLength <= MAX_SPEECH_BYTES &&
    (last || audio.byteLength > 0)
  );
}
export const isSpeechId = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;

// What the listening pill shows. `words` are the user's, while and after they are said.
export type PillMode = "listening" | "words" | "message";
export type Pill = { mode: PillMode; text: string };

const PILL_MODES: readonly string[] = ["listening", "words", "message"];
// Longer than the longest answer (MAX_ANSWER_CHARS), so no answer is ever dropped.
const MAX_PILL_TEXT = 600;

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

// What the main window shows while Peb listens: the desktop orb and its pill are hidden then.
export type VoiceView = { state: "idle" | "listening" | "busy"; pill: Pill | null };
