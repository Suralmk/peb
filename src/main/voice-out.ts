import { deepgramVoice } from "../providers/tts/deepgram";
import { createElevenLabsVoice } from "../providers/tts/elevenlabs";
import { minimaxVoice } from "../providers/tts/minimax";
import {
  piperSampleRate,
  piperSpeak,
  type PiperFiles,
  type RunProgram,
} from "../providers/tts/piper-local";
import type { SpeechStream, TtsError, TtsProvider } from "../providers/tts/types";
import { fail, ok, type Result } from "../shared/result";
import type { KeyProvider, VoiceProvider } from "../shared/settings";

export const VOICE_OUT_TIMEOUT_MS = 15_000;

export const VOICE_OUT_MESSAGES = {
  noKey: (name: string) => `I need your ${name} key to speak. You can add it in Settings.`,
  auth: (name: string) =>
    `Your ${name} key didn't work for my voice. You can change it in Settings.`,
  credit: (name: string) => `Your ${name} account is out of credit, so I can't speak right now.`,
  piperMissing: "I need the voice files first. Download them in Settings, next to Voice.",
  failed: "I couldn't speak that.",
} as const;

export const VOICE_NAMES: Record<Exclude<VoiceProvider, "off">, string> = {
  deepgram: "Deepgram",
  elevenlabs: "ElevenLabs",
  minimax: "MiniMax",
  hasab: "Hasab",
  "piper-local": "Piper",
};

type Cloud = Exclude<VoiceProvider, "off" | "piper-local">;

// Problems worth telling the user about; the rest (busy, a slow network) are only logged.
function cloudMessage(error: TtsError, name: string): string | undefined {
  if (error === "auth") return VOICE_OUT_MESSAGES.auth(name);
  if (error === "credit") return VOICE_OUT_MESSAGES.credit(name);
  return undefined;
}

export type SpeechResult =
  | Result<Uint8Array | (SpeechStream & { cancel: () => void })>
  | { ok: false; error: string; quiet: true };

// Turns one line into speech with the chosen voice. Returns the audio, or a message for the user
// (`quiet` failures are logged, not shown).
export function createVoiceOut(o: {
  keyFor: (provider: KeyProvider) => string | undefined;
  cloudFetch: typeof fetch;
  piper: {
    files: () => PiperFiles;
    exists: (path: string) => boolean;
    readText: (path: string) => string;
    run: RunProgram;
  };
  // Built by the caller: it needs a socket and the chosen language and speaker.
  hasab: TtsProvider;
  providers?: Partial<Record<Cloud, TtsProvider>>;
}) {
  const cloud: Record<Cloud, TtsProvider> = {
    deepgram: o.providers?.deepgram ?? deepgramVoice,
    elevenlabs: o.providers?.elevenlabs ?? createElevenLabsVoice(),
    minimax: o.providers?.minimax ?? minimaxVoice,
    hasab: o.hasab,
  };
  const quiet = (error: string): SpeechResult => ({ ok: false, error, quiet: true });

  return {
    synthesize: async (
      provider: Exclude<VoiceProvider, "off">,
      text: string,
    ): Promise<SpeechResult> => {
      if (provider === "piper-local") {
        const files = o.piper.files();
        if (![files.exe, files.model, files.config].every(o.piper.exists)) {
          return fail(VOICE_OUT_MESSAGES.piperMissing);
        }
        let rate: number | undefined;
        try {
          rate = piperSampleRate(o.piper.readText(files.config));
        } catch {
          rate = undefined;
        }
        if (rate === undefined) return fail(VOICE_OUT_MESSAGES.piperMissing);
        const reply = await piperSpeak({ text, files, sampleRate: rate, run: o.piper.run });
        return reply.kind === "audio" ? ok(reply.audio) : quiet(VOICE_OUT_MESSAGES.failed);
      }

      const name = VOICE_NAMES[provider];
      const key = o.keyFor(provider);
      if (key === undefined || key === "") return fail(VOICE_OUT_MESSAGES.noKey(name));
      // The time limit is for the first sound; the speaker decides how long a stream may go on.
      const abort = new AbortController();
      const cancel = (): void => {
        abort.abort();
      };
      const timer = setTimeout(cancel, VOICE_OUT_TIMEOUT_MS);
      const reply = await cloud[provider]({
        text,
        key,
        fetch: o.cloudFetch,
        signal: abort.signal,
      }).finally(() => {
        clearTimeout(timer);
      });
      if (reply.kind === "stream") {
        return ok({ sampleRate: reply.sampleRate, pieces: reply.pieces, cancel });
      }
      if (reply.kind === "audio") return ok(reply.audio);
      const message = cloudMessage(reply.error, name);
      return message === undefined ? quiet(VOICE_OUT_MESSAGES.failed) : fail(message);
    },
  };
}
