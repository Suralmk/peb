// Shared by the orb window (which records) and main (which sends audio to the ears).

// Whisper and the cloud ears all take 16 kHz mono speech.
export const SAMPLE_RATE = 16_000;

// The longest sentence Peb listens to.
export const MAX_SPEECH_MS = 10_000;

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
