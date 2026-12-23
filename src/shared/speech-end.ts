import { MAX_SPEECH_MS } from "./voice";

// Decides, from the loudness of each 30 ms frame, when the user has finished speaking. Simple on
// purpose: a model-based detector can replace it when the wake word arrives.

export const FRAME_MS = 30;

export type SpeechVerdict = "continue" | "end" | "no-speech";

// A pause this long ends the sentence. Shorter ones are people thinking (0.8 s cut them off).
const SILENCE_MS = 1_500;
const NO_SPEECH_MS = 5_000;
// The room's noise is the quietest 150 ms heard so far, not the first moment: the user may already
// be talking then, and their own voice must not count as noise.
const NOISE_FRAMES = 5;
// Loudness (RMS of samples in -1..1) a frame needs to count as speech: well above the room's
// noise, but never below a floor (a silent room) or above a ceiling (speech from the first frame).
const NOISE_RATIO = 3;
const MIN_LEVEL = 0.01;
const MAX_LEVEL = 0.05;
// Once someone is speaking, softer words still count.
const KEEP_RATIO = 0.7;
// Loud frames in a row before speech counts as started, or as going on, so a click doesn't.
const START_FRAMES = 3;
const KEEP_FRAMES = 2;

export function createSpeechEnd(): { push: (rms: number) => SpeechVerdict } {
  let elapsed = 0;
  let recent: number[] = [];
  let noise = Infinity;
  let loudRun = 0;
  let speaking = false;
  let quietMs = 0;

  return {
    push: (rms) => {
      elapsed += FRAME_MS;
      recent = [...recent, rms].slice(-NOISE_FRAMES);
      if (recent.length === NOISE_FRAMES) {
        noise = Math.min(noise, recent.reduce((sum, r) => sum + r, 0) / NOISE_FRAMES);
      }
      const start = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, noise * NOISE_RATIO));

      loudRun = rms > (speaking ? start * KEEP_RATIO : start) ? loudRun + 1 : 0;
      if (loudRun >= START_FRAMES) speaking = true;
      if (speaking) quietMs = loudRun >= KEEP_FRAMES ? 0 : quietMs + FRAME_MS;

      if (speaking && quietMs >= SILENCE_MS) return "end";
      if (elapsed >= MAX_SPEECH_MS) return speaking ? "end" : "no-speech";
      if (!speaking && elapsed >= NO_SPEECH_MS) return "no-speech";
      return "continue";
    },
  };
}

const TARGET_PEAK = 0.9;
const MAX_GAIN = 20;

// Raises a quiet recording (a mic far away, a soft voice) so its loudest sample reaches 0.9,
// at most 20 times, before it goes to the ears. Whisper hears quiet speech much worse.
export function normalizeLevel(frames: readonly Float32Array[]): Float32Array[] {
  let peak = 0;
  for (const frame of frames) for (const s of frame) peak = Math.max(peak, Math.abs(s));
  if (peak === 0 || peak >= TARGET_PEAK) return [...frames];
  const gain = Math.min(MAX_GAIN, TARGET_PEAK / peak);
  return frames.map((frame) => frame.map((s) => s * gain));
}
