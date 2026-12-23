import { deepgram } from "../providers/stt/deepgram";
import type { ConnectSocket } from "../providers/live-socket";
import { openDeepgramLive } from "../providers/stt/deepgram-live";
import { hasabTranscribe, openHasabLive } from "../providers/stt/hasab";
import type { LiveSession, OnWords } from "../providers/stt/live";
import type { SttError, SttProvider } from "../providers/stt/types";
import { createWhisperLocal } from "../providers/stt/whisper-local";
import { fail, ok, type Result } from "../shared/result";
import type { HasabLanguage } from "../shared/hasab";
import type { EarsProvider, KeyProvider } from "../shared/settings";
import { SAMPLE_RATE } from "../shared/voice";
import { encodeWav } from "./wav";

export const EARS_MESSAGES = {
  unreachable: "I couldn't reach Whisper. Try again in a moment.",
  slow: "Whisper took too long. Try a shorter sentence.",
  failed: "I couldn't make out the words. Try again.",
  cloudNotReady:
    "Those ears aren't ready yet. Choose Whisper, Deepgram or Hasab in Settings for now.",
  noKey: (name: string) => `I need your ${name} key first. You can add it in Settings.`,
  auth: (name: string) => `Your ${name} key didn't work. You can change it in Settings.`,
  credit: (name: string) => `Your ${name} account is out of credit, so I can't hear you right now.`,
  busy: (name: string) => `${name} is busy right now. Try again in a moment.`,
  unreachableCloud: (name: string) =>
    `I couldn't reach ${name}. Check your connection and try again.`,
  slowCloud: (name: string) => `${name} took too long to answer. Try again.`,
} as const;

const EARS_TIMEOUT_MS = 20_000;
// Problems that sending the sentence again can't fix: say so at once.
const FINAL_ERRORS: readonly SttError[] = ["auth", "credit", "busy"];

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
    case "credit":
      return EARS_MESSAGES.credit(name);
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

export type LiveEars = {
  push: (samples: Int16Array) => void;
  finish: () => Promise<Result<string> | undefined>;
  cancel: () => void;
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
  hasabLanguage?: () => HasabLanguage;
  // Opens a WebSocket for live ears. Without it, the whole sentence is sent at the end.
  connect?: ConnectSocket;
}): {
  transcribe: (samples: Int16Array) => Promise<Result<string>>;
  live: (onWords?: OnWords) => LiveEars | undefined;
} {
  const language = (): HasabLanguage => o.hasabLanguage?.() ?? "eng";
  const openLive = (
    provider: EarsProvider,
    onWords: OnWords | undefined,
  ): { session: LiveSession; name: string } | undefined => {
    const connect = o.connect;
    if ((provider !== "deepgram" && provider !== "hasab") || connect === undefined)
      return undefined;
    const key = o.keyFor(provider);
    if (key === undefined || key === "") return undefined;
    const shared = { key, connect, ...(onWords === undefined ? {} : { onWords }) };
    return provider === "deepgram"
      ? { session: openDeepgramLive(shared), name: "Deepgram" }
      : {
          session: openHasabLive({ ...shared, language: language(), fetch: o.cloudFetch }),
          name: "Hasab",
        };
  };
  return {
    // Live ears for one sentence, when the chosen ears have them and a key is saved.
    live: (onWords) => {
      const live = openLive(o.provider(), onWords);
      if (live === undefined) return undefined;
      const { session, name } = live;
      return {
        push: session.push,
        cancel: session.cancel,
        // The words, a problem worth telling, or undefined: then the whole recording is sent.
        finish: async () => {
          const reply = await session.finish();
          if (reply.kind === "text") return ok(reply.text);
          return FINAL_ERRORS.includes(reply.error)
            ? fail(cloudMessage(reply.error, name))
            : undefined;
        },
      };
    },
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

      if (chosen === "hasab") {
        const key = o.keyFor("hasab");
        if (key === undefined || key === "") return fail(EARS_MESSAGES.noKey("Hasab"));
        if (o.connect === undefined) return fail(EARS_MESSAGES.failed);
        const reply = await hasabTranscribe({
          samples,
          key,
          language: language(),
          fetch: o.cloudFetch,
          connect: o.connect,
          finishMs: EARS_TIMEOUT_MS,
        });
        return reply.kind === "text" ? ok(reply.text) : fail(cloudMessage(reply.error, "Hasab"));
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
