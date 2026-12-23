import type { OrbState } from "../shared/orb";
import type { Result } from "../shared/result";
import type { Pill } from "../shared/voice";
import type { Answer } from "../shared/answer";
import type { LiveEars } from "./ears";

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

// Follow-up listening (v0.3.0): after Peb answers a spoken request it listens again, so a
// conversation doesn't need the shortcut every time. It waits this long after Peb stops speaking
// (or after the done sound when it doesn't speak), so the microphone doesn't hear Peb itself.
export const FOLLOW_UP_DELAY_MS = 700;
// Follow-ups in a row before Peb waits for the shortcut again, in case a noisy room keeps it going.
export const MAX_FOLLOW_UPS = 10;

// Said as a follow-up, these end the conversation quietly instead of going to the brain.
const GOODBYES = new Set([
  "no",
  "nope",
  "no thanks",
  "no thank you",
  "nothing",
  "nothing else",
  "thats all",
  "thats it",
  "thats all thanks",
  "thats all thank you",
  "never mind",
  "nevermind",
  "bye",
  "goodbye",
  "bye peb",
  "go to sleep",
  "thanks",
  "thank you",
  "ok thanks",
  "okay thanks",
  "ok thank you",
  "okay thank you",
  "thanks peb",
  "thank you peb",
]);

export const isGoodbye = (words: string): boolean =>
  GOODBYES.has(
    words
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z ]+/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );

export type VoiceProblem = "no-speech" | "mic";
export type VoiceState = "idle" | "listening" | "busy";

// One spoken request: the shortcut opens the microphone (orb listening), the orb window sends the
// sentence back, the ears turn it into words, and the words take the same path as a typed request.
// With follow-ups on, Peb then listens again until the user is quiet or says goodbye.
export function createVoice(o: {
  setOrb: (state: OrbState) => void;
  showPill: (pill: Pill | undefined) => void;
  startCapture: () => void;
  stopCapture: () => void;
  transcribe: (samples: Int16Array) => Promise<Result<string>>;
  // Live ears for one sentence, opened when listening starts; undefined without them. `onWords`
  // gets the words so far while they are said.
  live?: (onWords: (words: string) => void) => LiveEars | undefined;
  // Called when listening starts: stops Peb mid-sentence and warms up the brain's connection.
  onListen?: () => void;
  // Answers the words. It settles the orb itself (done, speaking or idle).
  ask: (text: string) => Promise<Answer>;
  followUp?: {
    // Checked when the follow-up would start: the setting, and that the orb can be seen.
    enabled: () => boolean;
    // Resolves when Peb has finished saying its answer.
    speechDone: () => Promise<void>;
  };
}) {
  let state: VoiceState = "idle";
  let live: LiveEars | undefined;
  // Bumped when a sentence starts and when its words are settled, so late words never show.
  let sentence = 0;
  const dropLive = (): void => {
    sentence += 1;
    live?.cancel();
    live = undefined;
  };
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let followTimer: ReturnType<typeof setTimeout> | undefined;
  // Bumped by the shortcut and by each scheduled follow-up, so a late one never starts after the
  // user has done something else.
  let session = 0;
  let followUps = 0;
  let followingUp = false;

  // Bumped with every change of the pill, so an old answer never hides what came after it.
  let shown = 0;
  const pill = (next: Pill | undefined): void => {
    shown += 1;
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    hideTimer = undefined;
    o.showPill(next);
  };

  // A message in the pill, read (and said, when Peb is saying it) and then gone. The orb is left
  // as it is.
  const showMessage = (message: string, said?: Promise<void>): void => {
    state = "idle";
    pill({ mode: "message", text: message });
    const mine = shown;
    const hide = (): void => {
      if (mine === shown) pill(undefined);
    };
    hideTimer = setTimeout(() => {
      hideTimer = undefined;
      if (said === undefined) hide();
      else void said.then(hide);
    }, readingMs(message));
  };

  const finishWith = (message: string): void => {
    o.setOrb("idle");
    showMessage(message);
  };

  // The end of a follow-up with nothing (more) to do: back to idle without a message.
  const endQuietly = (): void => {
    state = "idle";
    followingUp = false;
    o.setOrb("idle");
    pill(undefined);
  };

  const listen = (followUp: boolean, text: string = VOICE_MESSAGES.listening): void => {
    if (followTimer !== undefined) clearTimeout(followTimer);
    followTimer = undefined;
    state = "listening";
    followingUp = followUp;
    o.onListen?.();
    dropLive();
    const mine = sentence;
    o.setOrb("listening");
    pill({ mode: "listening", text });
    live = o.live?.((words) => {
      if (mine === sentence && words !== "") pill({ mode: "words", text: words });
    });
    o.startCapture();
  };

  // After an answer: listen again once Peb has said it. A message being read stays in the pill.
  const scheduleFollowUp = (message: string | undefined): void => {
    const f = o.followUp;
    if (f === undefined || followUps >= MAX_FOLLOW_UPS) return;
    session += 1;
    const mine = session;
    void f.speechDone().then(() => {
      if (mine !== session) return;
      followTimer = setTimeout(() => {
        followTimer = undefined;
        if (mine !== session || state !== "idle" || !f.enabled()) return;
        followUps += 1;
        listen(true, message);
      }, FOLLOW_UP_DELAY_MS);
    });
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
      session += 1;
      followUps = 0;
      listen(false);
    },

    // A piece of the sentence while it is said, for live ears.
    chunk: (samples: Int16Array): void => {
      if (state === "listening") live?.push(samples);
    },

    // The recorded sentence from the orb window.
    audio: async (samples: Int16Array): Promise<void> => {
      if (state !== "listening") return;
      state = "busy";
      o.setOrb("working");
      try {
        const liveSession = live;
        live = undefined;
        // Live words if they came; otherwise the whole sentence goes the ordinary way.
        const words =
          liveSession === undefined
            ? await o.transcribe(samples)
            : ((await liveSession.finish()) ?? (await o.transcribe(samples)));
        sentence += 1;
        if (!words.ok) {
          finishWith(words.error);
          return;
        }
        // In a follow-up, nothing caught or a goodbye ends the conversation without a word.
        if (followingUp && (words.value === "" || isGoodbye(words.value))) {
          endQuietly();
          return;
        }
        if (words.value === "") {
          finishWith(VOICE_MESSAGES.notCaught);
          return;
        }
        pill({ mode: "words", text: words.value });
        const result = await o.ask(words.value);
        // A failure or Peb's own answer stays in the pill to be read; a task done hides it.
        const toRead = !result.ok || result.reply === true;
        if (toRead) showMessage(result.message, o.followUp?.speechDone());
        else {
          state = "idle";
          pill(undefined);
        }
        scheduleFollowUp(toRead ? result.message : undefined);
      } catch (error) {
        console.error("Peb could not finish a spoken request", error);
        finishWith(VOICE_MESSAGES.failed);
      }
    },

    // The orb window couldn't record: nothing was said, or the microphone isn't available.
    problem: (problem: VoiceProblem): void => {
      if (state !== "listening") return;
      dropLive();
      if (problem === "no-speech" && followingUp) {
        endQuietly();
        return;
      }
      finishWith(problem === "mic" ? VOICE_MESSAGES.mic : VOICE_MESSAGES.noSpeech);
    },
  };
}
