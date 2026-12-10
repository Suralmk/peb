import type { OrbState } from "../shared/orb";
import type { Result } from "../shared/result";
import type { Pill } from "../shared/voice";
import type { Answer } from "../shared/answer";

export const VOICE_MESSAGES = {
  listening: "Listening…",
  noSpeech: "I didn't hear anything.",
  notCaught: "I didn't catch that. Try again.",
  mic: "I can't use the microphone. Check it in Windows settings.",
  failed: "Something went wrong. Try again.",
} as const;

// How long a message stays in the pill before it fades: at least 3 s, longer for long replies.
export const MESSAGE_MS = 3000;
export const readingMs = (text: string): number => Math.max(MESSAGE_MS, text.length * 60);

export type VoiceProblem = "no-speech" | "mic";
export type VoiceState = "idle" | "listening" | "busy";

// One spoken request: the shortcut opens the microphone (orb listening), the orb window sends the
// sentence back, the ears turn it into words, and the words take the same path as a typed request.
export function createVoice(o: {
  setOrb: (state: OrbState) => void;
  showPill: (pill: Pill | undefined) => void;
  startCapture: () => void;
  stopCapture: () => void;
  transcribe: (samples: Int16Array) => Promise<Result<string>>;
  ask: (text: string) => Promise<Answer>;
}) {
  let state: VoiceState = "idle";
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const pill = (next: Pill | undefined): void => {
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    hideTimer = undefined;
    o.showPill(next);
  };

  const finishWith = (message: string): void => {
    state = "idle";
    o.setOrb("idle");
    pill({ mode: "message", text: message });
    hideTimer = setTimeout(() => {
      hideTimer = undefined;
      o.showPill(undefined);
    }, readingMs(message));
  };

  return {
    state: (): VoiceState => state,

    // The shortcut: start listening, or stop early if already listening. Ignored while busy.
    toggle: (): void => {
      if (state === "busy") return;
      if (state === "listening") {
        o.stopCapture();
        return;
      }
      state = "listening";
      o.setOrb("listening");
      pill({ mode: "listening", text: VOICE_MESSAGES.listening });
      o.startCapture();
    },

    // The recorded sentence from the orb window.
    audio: async (samples: Int16Array): Promise<void> => {
      if (state !== "listening") return;
      state = "busy";
      o.setOrb("working");
      try {
        const words = await o.transcribe(samples);
        if (!words.ok) {
          finishWith(words.error);
          return;
        }
        if (words.value === "") {
          finishWith(VOICE_MESSAGES.notCaught);
          return;
        }
        pill({ mode: "words", text: words.value });
        const result = await o.ask(words.value);
        // A failure or Peb's own answer stays in the pill to be read; a task done hides it.
        if (!result.ok || result.reply === true) {
          finishWith(result.message);
          return;
        }
        state = "idle";
        pill(undefined);
      } catch (error) {
        console.error("Peb could not finish a spoken request", error);
        finishWith(VOICE_MESSAGES.failed);
      }
    },

    // The orb window couldn't record: nothing was said, or the microphone isn't available.
    problem: (problem: VoiceProblem): void => {
      if (state !== "listening") return;
      finishWith(problem === "mic" ? VOICE_MESSAGES.mic : VOICE_MESSAGES.noSpeech);
    },
  };
}
