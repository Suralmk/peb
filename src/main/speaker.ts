import type { VoiceProvider } from "../shared/settings";
import type { SpeechStream } from "../providers/tts/types";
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
  // One piece of a streamed line, played as it comes; `last` ends the line.
  playPiece: (piece: { id: number; sampleRate: number; audio: Uint8Array; last: boolean }) => void;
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

  // Hands a streamed line to the orb window as it arrives, for as long as it is the current one.
  const pass = async (id: number, line: SpeechStream, wanted: () => boolean): Promise<void> => {
    try {
      for await (const audio of line.pieces) {
        if (!wanted()) return;
        o.playPiece({ id, sampleRate: line.sampleRate, audio, last: false });
      }
    } catch (error) {
      // What already arrived is still said.
      if (wanted()) console.error("Peb's voice stopped early", error);
    }
    if (wanted()) {
      o.playPiece({ id, sampleRate: line.sampleRate, audio: new Uint8Array(), last: true });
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
      if (id !== current) {
        if (speech.ok && !(speech.value instanceof Uint8Array)) speech.value.cancel();
        return;
      }
      if (!speech.ok) {
        o.release();
        if ("quiet" in speech) console.error(`Peb's voice failed: ${speech.error}`);
        else o.onProblem(speech.error);
        return;
      }
      const line = speech.value;
      await new Promise<void>((resolve) => {
        const timer = timers.set(() => {
          if (finishCurrent === done) {
            finishCurrent = undefined;
            // Also silences a line that is somehow still going.
            o.stopPlaying();
          }
          done();
        }, MAX_SPEECH_WAIT_MS);
        function done(): void {
          timers.clear(timer);
          if (!(line instanceof Uint8Array)) line.cancel();
          resolve();
        }
        finishCurrent = done;
        if (line instanceof Uint8Array) o.play(id, line);
        else void pass(id, line, () => finishCurrent === done);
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
