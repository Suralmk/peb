import type { CaptureProblem } from "../shared/bridge";
import { createSpeechEnd, FRAME_MS } from "../shared/speech-end";
import { openMicrophone, type Microphone } from "./microphone";

// Less than this much audio when stopped early counts as nothing said.
const MIN_SPEECH_MS = 300;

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
  onProblem: (problem: CaptureProblem) => void;
}): { start: () => void; stop: () => void } {
  let mic: Microphone | undefined;
  let frames: Float32Array[] = [];
  let active = false;
  let detector = createSpeechEnd();

  const finish = (outcome: "audio" | CaptureProblem): void => {
    if (!active) return;
    active = false;
    mic?.close();
    mic = undefined;
    o.onLevel(0);
    if (outcome === "audio") o.onAudio(toInt16(frames).buffer);
    else o.onProblem(outcome);
    frames = [];
  };

  return {
    start: () => {
      if (active) return;
      active = true;
      frames = [];
      detector = createSpeechEnd();
      openMicrophone((frame) => {
        if (!active) return;
        frames.push(frame);
        const rms = rmsOf(frame);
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
