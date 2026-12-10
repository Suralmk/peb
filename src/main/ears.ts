import { deepgram } from "../providers/stt/deepgram";
import type { SttError, SttProvider } from "../providers/stt/types";
import { createWhisperLocal } from "../providers/stt/whisper-local";
import { fail, ok, type Result } from "../shared/result";
import type { EarsProvider, KeyProvider } from "../shared/settings";
import { SAMPLE_RATE } from "../shared/voice";
import { encodeWav } from "./wav";

export const EARS_MESSAGES = {
  unreachable: "I couldn't reach Whisper. Try again in a moment.",
  slow: "Whisper took too long. Try a shorter sentence.",
  failed: "I couldn't make out the words. Try again.",
  cloudNotReady: "Those ears aren't ready yet. Choose Whisper or Deepgram in Settings for now.",
  noKey: (name: string) => `I need your ${name} key first. You can add it in Settings.`,
  auth: (name: string) => `Your ${name} key didn't work. You can change it in Settings.`,
  busy: (name: string) => `${name} is busy right now. Try again in a moment.`,
  unreachableCloud: (name: string) =>
    `I couldn't reach ${name}. Check your connection and try again.`,
  slowCloud: (name: string) => `${name} took too long to answer. Try again.`,
} as const;

const EARS_TIMEOUT_MS = 20_000;

const localMessage = (error: SttError): string =>
  error === "unreachable"
    ? EARS_MESSAGES.unreachable
    : error === "slow"
      ? EARS_MESSAGES.slow
      : EARS_MESSAGES.failed;

function cloudMessage(error: SttError, name: string): string {
  switch (error) {
    case "auth":
      return EARS_MESSAGES.auth(name);
    case "busy":
      return EARS_MESSAGES.busy(name);
    case "unreachable":
      return EARS_MESSAGES.unreachableCloud(name);
    case "slow":
      return EARS_MESSAGES.slowCloud(name);
    case "failed":
      return EARS_MESSAGES.failed;
  }
}

// Cloud ears that are built, by the settings value, with their key and display name.
const CLOUD_EARS: Partial<
  Record<EarsProvider, { provider: SttProvider; key: KeyProvider; name: string }>
> = {
  deepgram: { provider: deepgram, key: "deepgram", name: "Deepgram" },
};

// Turns one recorded sentence into words with the chosen ears. Returns the words (possibly empty)
// or a plain message for the user.
export function createEars(o: {
  provider: () => EarsProvider;
  keyFor: (provider: KeyProvider) => string | undefined;
  whisperUrl: () => Promise<Result<string>>;
  // Loopback requests (local Whisper) and internet requests (cloud ears, through the system proxy).
  localFetch: typeof fetch;
  cloudFetch: typeof fetch;
}): { transcribe: (samples: Int16Array) => Promise<Result<string>> } {
  return {
    transcribe: async (samples) => {
      const chosen = o.provider();
      const signal = AbortSignal.timeout(EARS_TIMEOUT_MS);

      if (chosen === "whisper-local") {
        const url = await o.whisperUrl();
        if (!url.ok) return url;
        const reply = await createWhisperLocal(url.value)({
          wav: encodeWav(samples, SAMPLE_RATE),
          key: "",
          fetch: o.localFetch,
          signal,
        });
        return reply.kind === "text" ? ok(reply.text) : fail(localMessage(reply.error));
      }

      const cloud = CLOUD_EARS[chosen];
      if (cloud === undefined) return fail(EARS_MESSAGES.cloudNotReady);
      const key = o.keyFor(cloud.key);
      if (key === undefined || key === "") return fail(EARS_MESSAGES.noKey(cloud.name));
      const reply = await cloud.provider({
        wav: encodeWav(samples, SAMPLE_RATE),
        key,
        fetch: o.cloudFetch,
        signal,
      });
      return reply.kind === "text" ? ok(reply.text) : fail(cloudMessage(reply.error, cloud.name));
    },
  };
}
