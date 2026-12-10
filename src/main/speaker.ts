import type { VoiceProvider } from "../shared/settings";
import type { SpeechResult } from "./voice-out";

// The longest Peb waits for the orb window to say it finished playing.
export const MAX_SPEECH_WAIT_MS = 60_000;

// Says one line out loud with the chosen voice: keeps the orb's check up while it speaks (hold),
// then lets it go back to idle (release). A newer line, or listening again, stops the older one.
export function createSpeaker(o: {
  provider: () => VoiceProvider;
  synthesize: (provider: Exclude<VoiceProvider, "off">, text: string) => Promise<SpeechResult>;
  // Hands the audio to the orb window; it reports back through `spoken(id)`.
  play: (id: number, audio: Uint8Array) => void;
  stopPlaying: () => void;
  hold: () => void;
  release: () => void;
  onProblem: (message: string) => void;
  timers?: { set: typeof setTimeout; clear: typeof clearTimeout };
}) {
  const timers = o.timers ?? { set: setTimeout, clear: clearTimeout };
  let current = 0;
  let finishCurrent: (() => void) | undefined;

  const stop = (): void => {
    current += 1;
    const finish = finishCurrent;
    finishCurrent = undefined;
    if (finish !== undefined) {
      o.stopPlaying();
      finish();
    }
  };

  return {
    say: async (text: string): Promise<void> => {
      const provider = o.provider();
      if (provider === "off" || text.trim() === "") return;
      stop();
      const id = current;
      o.hold();
      let speech: SpeechResult;
      try {
        speech = await o.synthesize(provider, text);
      } catch (error) {
        console.error("Peb could not make its voice", error);
        speech = { ok: false, error: "", quiet: true };
      }
      if (id !== current) return;
      if (!speech.ok) {
        o.release();
        if ("quiet" in speech) console.error(`Peb's voice failed: ${speech.error}`);
        else o.onProblem(speech.error);
        return;
      }
      await new Promise<void>((resolve) => {
        const timer = timers.set(() => {
          if (finishCurrent === done) finishCurrent = undefined;
          done();
        }, MAX_SPEECH_WAIT_MS);
        function done(): void {
          timers.clear(timer);
          resolve();
        }
        finishCurrent = done;
        o.play(id, speech.value);
      });
      if (id === current) o.release();
    },
    // The orb window finished playing line `id`.
    spoken: (id: number): void => {
      if (id !== current) return;
      const finish = finishCurrent;
      finishCurrent = undefined;
      finish?.();
    },
    stop,
  };
}
