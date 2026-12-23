import { hasabVoiceLanguage, type HasabLanguage, type HasabSpeaker } from "../../shared/hasab";
import { isRecord } from "../../shared/validate";
import { startHasabStream } from "../hasab";
import type { ConnectSocket } from "../live-socket";
import { firstThenRest, pcmPieces } from "./pcm";
import type { TtsError, TtsProvider } from "./types";

class VoiceProblem extends Error {
  constructor(readonly kind: TtsError) {
    super(kind);
  }
}

// Hasab's streamed voice: start a stream, open its one-time WebSocket, and read a start message
// (with the sample rate), raw 16-bit pieces, then an end message. Only the line Peb says is sent;
// Hasab keeps it in the history of the user's account.
export function createHasabVoice(o: {
  connect: ConnectSocket;
  choice: () => { language: HasabLanguage; speaker: HasabSpeaker };
}): TtsProvider {
  return async ({ text, key, fetch, signal }) => {
    const { language, speaker } = o.choice();
    const started = await startHasabStream({
      fetch,
      path: "/tts/stream",
      key,
      body: {
        text,
        language: hasabVoiceLanguage(text, language),
        speaker_name: speaker,
        sample_rate: 22500,
      },
      signal,
    });
    if (!started.ok) return { kind: "error", error: started.error };
    if (signal.aborted) return { kind: "error", error: "slow" };

    const waiting: Uint8Array[] = [];
    let rate: number | undefined;
    let ended = false;
    let problem: TtsError | undefined;
    let wake: (() => void) | undefined;
    const changed = (): void => {
      wake?.();
      wake = undefined;
    };
    const stop = (error?: TtsError): void => {
      if (!ended) problem ??= error;
      ended = true;
      changed();
    };

    try {
      const socket = o.connect(started.url, []);
      const onAbort = (): void => {
        stop("slow");
        socket.close();
      };
      signal.addEventListener("abort", onAbort, { once: true });
      socket.binaryType = "arraybuffer";
      socket.onmessage = ({ data }) => {
        if (data instanceof ArrayBuffer) {
          waiting.push(new Uint8Array(data));
          changed();
          return;
        }
        if (typeof data !== "string") return;
        let message: unknown;
        try {
          message = JSON.parse(data);
        } catch {
          return;
        }
        if (!isRecord(message)) return;
        if (message["type"] === "start") {
          const said = message["sample_rate"];
          if (typeof said === "number" && said >= 8000 && said <= 48000) rate = said;
          else stop("failed");
          changed();
        } else if (message["type"] === "end") stop();
        else if (message["type"] === "error") stop("failed");
      };
      socket.onerror = () => {
        stop("unreachable");
      };
      socket.onclose = () => {
        stop("unreachable");
      };

      const change = (): Promise<void> =>
        new Promise((resolve) => {
          wake = resolve;
        });
      const chunks = async function* (): AsyncGenerator<Uint8Array, void, undefined> {
        try {
          for (;;) {
            const next = waiting.shift();
            if (next !== undefined) yield next;
            else if (problem !== undefined) throw new VoiceProblem(problem);
            else if (ended) return;
            else await change();
          }
        } finally {
          signal.removeEventListener("abort", onAbort);
          socket.close();
        }
      };

      const ready = (): boolean => rate !== undefined || ended;
      while (!ready()) await change();
      if (rate === undefined) {
        signal.removeEventListener("abort", onAbort);
        socket.close();
        return { kind: "error", error: problem ?? "failed" };
      }
      const pieces = await firstThenRest(pcmPieces(chunks(), rate));
      return pieces === undefined
        ? { kind: "error", error: "failed" }
        : { kind: "stream", sampleRate: rate, pieces };
    } catch (error) {
      return { kind: "error", error: error instanceof VoiceProblem ? error.kind : "unreachable" };
    }
  };
}
