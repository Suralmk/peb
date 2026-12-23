import type { HasabLanguage } from "../../shared/hasab";
import { isRecord } from "../../shared/validate";
import { startHasabStream } from "../hasab";
import { SOCKET_OPEN, type ConnectSocket, type LiveSocket } from "../live-socket";
import { toBytes, type LiveSession, type OnWords } from "./live";
import type { SttError, SttReply } from "./types";

const START_TIMEOUT_MS = 10_000;
// After the sentence ends: the start request and the socket may still be on their way.
export const HASAB_FINISH_MS = 8000;
// 100 ms of 16 kHz speech, inside the 50 to 250 ms Hasab asks for.
const PIECE_SAMPLES = 1600;

const socketError = (code: unknown): SttError =>
  code === "insufficient_tokens"
    ? "credit"
    : code === "service_unavailable"
      ? "unreachable"
      : "failed";

// Hasab's live transcription: start a stream, open its one-time WebSocket, send 16-bit PCM while
// it is said. Each result holds the whole text of its segment so far, so it replaces the one
// before. Hasab charges per started minute for each stream that got audio, and keeps the
// transcript (not the audio) in the user's Hasab account.
export function openHasabLive(o: {
  key: string;
  language: HasabLanguage;
  fetch: typeof fetch;
  connect: ConnectSocket;
  onWords?: OnWords;
  finishMs?: number;
}): LiveSession {
  const segments = new Map<unknown, { text: string; final: string }>();
  const queue: Uint8Array[] = [];
  const starting = new AbortController();
  let socket: LiveSocket | undefined;
  let error: SttError | undefined;
  let cancelled = false;
  let finishing = false;
  let complete = false;
  let settle: ((reply: SttReply) => void) | undefined;

  const text = (pick: (s: { text: string; final: string }) => string): string =>
    [...segments.values()].map(pick).filter(Boolean).join(" ").trim();
  const reply = (): SttReply =>
    error === undefined
      ? { kind: "text", text: text((s) => s.final || s.text) }
      : { kind: "error", error };
  const end = (problem?: SttError): void => {
    error ??= problem;
    settle?.(reply());
    settle = undefined;
  };
  const sendClose = (): void => {
    socket?.send(JSON.stringify({ type: "CloseStream" }));
  };
  const closeQuietly = (): void => {
    starting.abort();
    try {
      socket?.close();
    } catch {
      // Already closing.
    }
  };

  const onMessage = (data: unknown): void => {
    if (typeof data !== "string" || cancelled) return;
    let message: unknown;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    if (!isRecord(message)) return;
    if (message["type"] === "Error") {
      end(socketError(message["code"]));
    } else if (message["type"] === "CloseStream") {
      complete = true;
      end(finishing ? undefined : "failed");
    } else if (message["type"] === "Results") {
      const channel = isRecord(message["channel"]) ? message["channel"] : {};
      const alternatives = Array.isArray(channel["alternatives"]) ? channel["alternatives"] : [];
      const first: unknown = alternatives[0];
      const words = isRecord(first) ? first["transcript"] : undefined;
      if (typeof words !== "string") return;
      const metadata = isRecord(message["metadata"]) ? message["metadata"] : {};
      const id = metadata["segment_id"];
      const segment = segments.get(id) ?? { text: "", final: "" };
      segment.text = words.trim();
      if (message["is_final"] === true) segment.final = segment.text;
      segments.set(id, segment);
      o.onWords?.(text((s) => s.text));
    }
  };

  const start = async (): Promise<void> => {
    const timer = setTimeout(() => {
      starting.abort();
    }, START_TIMEOUT_MS);
    const started = await startHasabStream({
      fetch: o.fetch,
      path: "/audio/transcribe/stream",
      key: o.key,
      body: {
        source_language: o.language,
        sample_rate: 16000,
        channels: 1,
        encoding: "pcm16",
      },
      signal: starting.signal,
    });
    clearTimeout(timer);
    // Nothing is charged for a socket that is never opened.
    if (cancelled || error !== undefined) return;
    if (!started.ok) {
      end(started.error);
      return;
    }
    const opened = o.connect(started.url, []);
    socket = opened;
    opened.binaryType = "arraybuffer";
    opened.onopen = () => {
      if (cancelled || error !== undefined) {
        closeQuietly();
        return;
      }
      for (const piece of queue.splice(0)) opened.send(piece);
      if (finishing) sendClose();
    };
    opened.onmessage = (event) => {
      onMessage(event.data);
    };
    opened.onerror = () => {
      if (!complete) end("unreachable");
    };
    // Closed without Hasab's own CloseStream: the last words may be missing.
    opened.onclose = () => {
      if (!complete) end("unreachable");
    };
  };
  start().catch(() => {
    end("unreachable");
  });

  return {
    push: (samples) => {
      if (finishing || cancelled || error !== undefined) return;
      const bytes = toBytes(samples);
      if (socket?.readyState === SOCKET_OPEN) socket.send(bytes);
      else queue.push(bytes);
    },
    finish: () => {
      if (error !== undefined) return Promise.resolve(reply());
      finishing = true;
      const answer = new Promise<SttReply>((resolve) => {
        const timer = setTimeout(() => {
          end("slow");
        }, o.finishMs ?? HASAB_FINISH_MS);
        settle = (r) => {
          clearTimeout(timer);
          resolve(r);
        };
      });
      if (socket?.readyState === SOCKET_OPEN) sendClose();
      return answer.finally(closeQuietly);
    },
    cancel: () => {
      cancelled = true;
      end("failed");
      closeQuietly();
    },
  };
}

// A recorded sentence through a fresh stream. Hasab's upload API would also work, but it keeps an
// audio record in the account; a stream keeps only the words.
export function hasabTranscribe(
  o: Omit<Parameters<typeof openHasabLive>[0], "onWords"> & { samples: Int16Array },
): Promise<SttReply> {
  const session = openHasabLive(o);
  for (let at = 0; at < o.samples.length; at += PIECE_SAMPLES) {
    session.push(o.samples.subarray(at, at + PIECE_SAMPLES));
  }
  return session.finish();
}
