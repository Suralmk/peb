import { isRecord } from "../../shared/validate";
import { DEEPGRAM_MODEL } from "./deepgram";
import type { SttReply } from "./types";

export const DEEPGRAM_LIVE_URL = "wss://api.deepgram.com/v1/listen";
// After the sentence ends, how long to wait for Deepgram's last words before giving up (the
// recorded sentence is then sent the ordinary way).
export const LIVE_FINISH_MS = 4000;

// The parts of a WebSocket Peb uses, so tests can stand in for the network.
export type LiveSocket = {
  binaryType: string;
  readyState: number;
  send: (data: ArrayBufferLike | ArrayBufferView | string) => void;
  close: () => void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
};
export type ConnectSocket = (url: string, protocols: string[]) => LiveSocket;

export type LiveSession = {
  push: (samples: Int16Array) => void;
  // The words, or an error (the caller then sends the whole recording instead).
  finish: () => Promise<SttReply>;
  cancel: () => void;
};

const OPEN = 1;

// Deepgram's live API: the sentence goes up in pieces while it is said, so the words are ready
// as soon as it ends. Opened when listening starts, which also gets the slow connection setup
// out of the way early. The key travels as a WebSocket subprotocol ("token", key), never in the
// URL. Only the sentence is sent.
export function openDeepgramLive(o: {
  key: string;
  connect: ConnectSocket;
  timers?: { set: typeof setTimeout; clear: typeof clearTimeout };
  finishMs?: number;
}): LiveSession {
  const timers = o.timers ?? { set: setTimeout, clear: clearTimeout };
  const query = new URLSearchParams({
    model: DEEPGRAM_MODEL,
    language: "en",
    encoding: "linear16",
    sample_rate: "16000",
    channels: "1",
    smart_format: "true",
  });
  const finals: string[] = [];
  const queue: Uint8Array[] = [];
  let failed = false;
  let closed = false;
  let settle: ((reply: SttReply) => void) | undefined;
  let finishing = false;

  let socket: LiveSocket;
  try {
    socket = o.connect(`${DEEPGRAM_LIVE_URL}?${query.toString()}`, ["token", o.key]);
  } catch {
    return {
      push: () => undefined,
      finish: () => Promise.resolve({ kind: "error", error: "unreachable" }),
      cancel: () => undefined,
    };
  }
  socket.binaryType = "arraybuffer";

  const words = (): SttReply => ({ kind: "text", text: finals.join(" ").trim() });
  const end = (reply: SttReply): void => {
    const done = settle;
    settle = undefined;
    done?.(reply);
  };
  const sendFinalize = (): void => {
    socket.send(JSON.stringify({ type: "Finalize" }));
  };

  socket.onopen = () => {
    for (const piece of queue.splice(0)) socket.send(piece);
    if (finishing) sendFinalize();
  };
  socket.onmessage = (event) => {
    if (typeof event.data !== "string") return;
    let message: unknown;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!isRecord(message)) return;
    if (message["type"] === "Error") {
      failed = true;
      end({ kind: "error", error: "failed" });
      return;
    }
    if (message["type"] !== "Results" || message["is_final"] !== true) return;
    const channel = isRecord(message["channel"]) ? message["channel"] : {};
    const alternatives = Array.isArray(channel["alternatives"]) ? channel["alternatives"] : [];
    const first: unknown = alternatives[0];
    const text = isRecord(first) ? first["transcript"] : undefined;
    if (typeof text === "string" && text.trim() !== "") finals.push(text.trim());
    if (finishing && message["from_finalize"] === true) end(words());
  };
  socket.onerror = () => {
    failed = true;
    end({ kind: "error", error: "unreachable" });
  };
  socket.onclose = () => {
    closed = true;
    // Closed after finishing: everything Deepgram had is in. Closed early: a failure.
    end(finishing && !failed ? words() : { kind: "error", error: "unreachable" });
  };

  const closeQuietly = (): void => {
    try {
      if (socket.readyState === OPEN) socket.send(JSON.stringify({ type: "CloseStream" }));
      socket.close();
    } catch {
      // Already closing.
    }
  };

  return {
    push: (samples) => {
      if (finishing || failed || closed) return;
      const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength).slice();
      if (socket.readyState === OPEN) socket.send(bytes);
      else queue.push(bytes);
    },
    finish: () => {
      if (failed || closed) return Promise.resolve({ kind: "error", error: "unreachable" });
      finishing = true;
      const reply = new Promise<SttReply>((resolve) => {
        const timer = timers.set(() => {
          end({ kind: "error", error: "slow" });
        }, o.finishMs ?? LIVE_FINISH_MS);
        settle = (r) => {
          timers.clear(timer);
          resolve(r);
        };
      });
      if (socket.readyState === OPEN) sendFinalize();
      return reply.finally(closeQuietly);
    },
    cancel: () => {
      failed = true;
      end({ kind: "error", error: "failed" });
      closeQuietly();
    },
  };
}
