import { createWhisperLocal } from "../providers/stt/whisper-local";
import type { SttError } from "../providers/stt/types";
import { fail, ok, type Result } from "../shared/result";
import type { EarsProvider } from "../shared/settings";
import { SAMPLE_RATE } from "../shared/voice";
import { encodeWav } from "./wav";

export const EARS_MESSAGES = {
  unreachable: "I couldn't reach Whisper. Try again in a moment.",
  slow: "Whisper took too long. Try a shorter sentence.",
  failed: "I couldn't make out the words. Try again.",
  cloudNotReady: "Cloud ears aren't ready yet. Choose Whisper in Settings for now.",
} as const;

const EARS_TIMEOUT_MS = 20_000;

const messageFor = (error: SttError): string =>
  error === "unreachable"
    ? EARS_MESSAGES.unreachable
    : error === "slow"
      ? EARS_MESSAGES.slow
      : EARS_MESSAGES.failed;

// Turns one recorded sentence into words with the chosen ears. Returns the words (possibly empty)
// or a plain message for the user.
export function createEars(o: {
  provider: () => EarsProvider;
  whisperUrl: () => Promise<Result<string>>;
  fetch: typeof fetch;
}): { transcribe: (samples: Int16Array) => Promise<Result<string>> } {
  return {
    transcribe: async (samples) => {
      // Cloud ears (OpenAI, Deepgram) come later in phase 6; nothing is sent until then.
      if (o.provider() !== "whisper-local") return fail(EARS_MESSAGES.cloudNotReady);
      const url = await o.whisperUrl();
      if (!url.ok) return url;
      const reply = await createWhisperLocal(url.value)({
        wav: encodeWav(samples, SAMPLE_RATE),
        fetch: o.fetch,
        signal: AbortSignal.timeout(EARS_TIMEOUT_MS),
      });
      return reply.kind === "text" ? ok(reply.text) : fail(messageFor(reply.error));
    },
  };
}
