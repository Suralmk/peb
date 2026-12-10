import type { CaptureProblem } from "../shared/voice";
import { createSpeechEnd, FRAME_MS, normalizeLevel } from "../shared/speech-end";
import { openMicrophone, type Microphone } from "./microphone";

// Less than this much audio when stopped early counts as nothing said.
const MIN_SPEECH_MS = 300;
// Live ears get the sentence in pieces about this long while it is said.
const CHUNK_MS = 100;

const rmsOf = (frame: Float32Array): number => {
  let sum = 0;
  for (const s of frame) sum += s * s;
  return Math.sqrt(sum / Math.max(1, frame.length));
};

const toInt16 = (frames: Float32Array[]): Int16Array<ArrayBuffer> => {
  const total = frames.reduce((n, f) => n + f.length, 0);
  const out = new Int16Array(total);
  let at = 0;
  for (const frame of frames) {
    for (const s of frame) {
      out[at] = Math.round(Math.max(-1, Math.min(1, s)) * 32767);
      at += 1;
    }
  }
  return out;
};

// One listening session: opens the microphone, ends the sentence on quiet, and hands back the
// samples (or a problem). The microphone is open only between start and finish.
export function createListener(o: {
  onLevel: (rms: number) => void;
  onAudio: (samples: ArrayBuffer) => void;
  // Pieces of the sentence as it is said, unchanged (no level boost), for live ears.
  onChunk: (samples: ArrayBuffer) => void;
  onProblem: (problem: CaptureProblem) => void;
}): { start: () => void; stop: () => void } {
  let mic: Microphone | undefined;
  let frames: Float32Array[] = [];
  let chunk: Float32Array[] = [];
  let active = false;
  const flushChunk = (): void => {
    if (chunk.length > 0) o.onChunk(toInt16(chunk).buffer);
    chunk = [];
  };
  let detector = createSpeechEnd();
  let loudest = 0;

  const finish = (outcome: "audio" | CaptureProblem): void => {
    if (!active) return;
    active = false;
    flushChunk();
    mic?.close();
    mic = undefined;
    o.onLevel(0);
    // No audio in the log, only how long and how loud: enough to tune the detector.
    console.info(
      `[listen] ${outcome}, ${String(frames.length * FRAME_MS)} ms, loudest ${loudest.toFixed(3)}`,
    );
    if (outcome === "audio") o.onAudio(toInt16(normalizeLevel(frames)).buffer);
    else o.onProblem(outcome);
    frames = [];
  };

  return {
    start: () => {
      if (active) return;
      active = true;
      frames = [];
      chunk = [];
      loudest = 0;
      detector = createSpeechEnd();
      openMicrophone((frame) => {
        if (!active) return;
        frames.push(frame);
        chunk.push(frame);
        if (chunk.length * FRAME_MS >= CHUNK_MS) flushChunk();
        const rms = rmsOf(frame);
        loudest = Math.max(loudest, rms);
        o.onLevel(rms);
        const verdict = detector.push(rms);
        if (verdict === "end") finish("audio");
        else if (verdict === "no-speech") finish("no-speech");
      }).then(
        (opened) => {
          if (active) mic = opened;
          else opened.close();
        },
        (error: unknown) => {
          console.error("Peb could not open the microphone", error);
          finish("mic");
        },
      );
    },
    // The shortcut again: send what was said so far, if anything.
    stop: () => {
      finish(frames.length * FRAME_MS >= MIN_SPEECH_MS ? "audio" : "no-speech");
    },
  };
}
