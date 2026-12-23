import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEars, EARS_MESSAGES } from "../../src/main/ears";
import type { LiveSocket } from "../../src/providers/live-socket";
import { hasabTranscribe, openHasabLive } from "../../src/providers/stt/hasab";
import { createHasabVoice } from "../../src/providers/tts/hasab";
import { systemPrompt } from "../../src/providers/llm/types";
import { createBrain } from "../../src/main/brain";
import { cleanReply, MAX_REPLY_CHARS } from "../../src/shared/reply";
import { hasabVoiceLanguage, replyLanguageRule } from "../../src/shared/hasab";
import { fail, ok } from "../../src/shared/result";
import { nextPieceAt } from "../../src/shared/speech-schedule";
import { isSpeechPiece } from "../../src/shared/voice";

const KEY = "HASAB_KEY_secret0123456789";
const SOCKET_URL = "wss://api.hasab.ai/ws/stream?ticket=abc";
const CLOSE = JSON.stringify({ type: "CloseStream" });

function fakeSocket() {
  const sent: (string | number)[] = [];
  let closed = 0;
  const socket: LiveSocket = {
    binaryType: "blob",
    readyState: 0,
    send: (data) => sent.push(typeof data === "string" ? data : (data as Uint8Array).byteLength),
    close: () => {
      closed += 1;
    },
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
  };
  return {
    socket,
    sent,
    closed: () => closed,
    open: () => {
      socket.readyState = 1;
      socket.onopen?.();
    },
    say: (message: object) => socket.onmessage?.({ data: JSON.stringify(message) }),
    pcm: (bytes: number[]) => socket.onmessage?.({ data: new Uint8Array(bytes).buffer }),
  };
}

function fakeStart(status = 200, body: unknown = { websocket_url: SOCKET_URL }) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn: typeof fetch = (url, init) => {
    calls.push({ url: url as string, init: init ?? {} });
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };
  return { fn, calls };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const results = (segment: number, transcript: string, final = false) => ({
  type: "Results",
  is_final: final,
  metadata: { segment_id: segment },
  channel: { alternatives: [{ transcript }] },
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("openHasabLive", () => {
  function open(over: Partial<Parameters<typeof openHasabLive>[0]> = {}) {
    const f = fakeSocket();
    const start = fakeStart();
    const urls: string[] = [];
    const words: string[] = [];
    const live = openHasabLive({
      key: KEY,
      language: "amh",
      fetch: start.fn,
      connect: (url) => {
        urls.push(url);
        return f.socket;
      },
      onWords: (w) => words.push(w),
      ...over,
    });
    return { f, start, urls, words, live };
  }

  it("starts with the key in a header, then opens the one-time address without it", async () => {
    const h = open();
    await settle();
    expect(h.start.calls[0]?.url).toBe("https://api.hasab.ai/api/v1/audio/transcribe/stream");
    expect((h.start.calls[0]?.init.headers as Record<string, string>)["authorization"]).toBe(
      `Bearer ${KEY}`,
    );
    expect(JSON.parse(h.start.calls[0]?.init.body as string)).toEqual({
      source_language: "amh",
      sample_rate: 16000,
      channels: 1,
      encoding: "pcm16",
    });
    expect(h.urls).toEqual([SOCKET_URL]);
    h.live.cancel();
  });

  it("replaces a segment's text, joins segments, and settles on CloseStream", async () => {
    const h = open();
    h.live.push(new Int16Array(10));
    await settle();
    h.f.open();
    h.live.push(new Int16Array(20));
    h.f.say(results(1, "ሰላም"));
    h.f.say(results(1, "ሰላም ነው", true));
    h.f.say(results(2, "ክፈት"));
    expect(h.words).toEqual(["ሰላም", "ሰላም ነው", "ሰላም ነው ክፈት"]);
    const reply = h.live.finish();
    expect(h.f.sent).toEqual([20, 40, CLOSE]);
    h.f.say(results(2, "ክፈት።", true));
    h.f.say({ type: "CloseStream" });
    expect(await reply).toEqual({ kind: "text", text: "ሰላም ነው ክፈት።" });
    expect(h.f.closed()).toBeGreaterThan(0);
  });

  it("a sentence that ends before the socket opens is still sent whole", async () => {
    const h = open();
    h.live.push(new Int16Array(4));
    const reply = h.live.finish();
    await settle();
    h.f.open();
    expect(h.f.sent).toEqual([8, CLOSE]);
    h.f.say(results(1, "hi", true));
    h.f.say({ type: "CloseStream" });
    expect(await reply).toEqual({ kind: "text", text: "hi" });
  });

  it("a connection lost before Hasab's last words is an error, not a cut sentence", async () => {
    const h = open();
    await settle();
    h.f.open();
    h.f.say(results(1, "delete", true));
    const reply = h.live.finish();
    h.f.socket.onclose?.();
    expect(await reply).toEqual({ kind: "error", error: "unreachable" });
  });

  it("never opens the socket when cancelled first, so nothing is charged", async () => {
    const h = open();
    h.live.cancel();
    await settle();
    expect(h.urls).toEqual([]);
  });

  it("opens no address but Hasab's own", async () => {
    for (const url of [
      "wss://evil.example/ws",
      "ws://api.hasab.ai/ws",
      "wss://api.hasab.ai.evil.example/",
    ]) {
      const h = open({ fetch: fakeStart(200, { websocket_url: url }).fn });
      await settle();
      expect(h.urls).toEqual([]);
      expect(await h.live.finish()).toEqual({ kind: "error", error: "failed" });
    }
  });

  it("reads Hasab's error codes", async () => {
    const h = open();
    await settle();
    h.f.open();
    h.f.say({ type: "Error", code: "insufficient_tokens", message: "x" });
    expect(await h.live.finish()).toEqual({ kind: "error", error: "credit" });
  });

  it("gives up when the last words never come", async () => {
    const h = open({ finishMs: 5 });
    await settle();
    h.f.open();
    expect(await h.live.finish()).toEqual({ kind: "error", error: "slow" });
  });

  it("sends a recording in 100 ms pieces", async () => {
    const f = fakeSocket();
    const reply = hasabTranscribe({
      samples: new Int16Array(4000),
      key: KEY,
      language: "eng",
      fetch: fakeStart().fn,
      connect: () => f.socket,
    });
    await settle();
    f.open();
    expect(f.sent).toEqual([3200, 3200, 1600, CLOSE]);
    f.say(results(1, "ok", true));
    f.say({ type: "CloseStream" });
    expect(await reply).toEqual({ kind: "text", text: "ok" });
  });
});

describe("Hasab ears", () => {
  const ears = (f: typeof fetch, socket: LiveSocket, key: string | undefined = KEY) =>
    createEars({
      provider: () => "hasab",
      keyFor: (p) => (p === "hasab" ? key : undefined),
      whisperUrl: () => Promise.resolve(fail("unused")),
      localFetch: f,
      cloudFetch: f,
      hasabLanguage: () => "amh",
      connect: () => socket,
    });

  it("a wrong key or no credit is said at once, without sending the sentence again", async () => {
    const wrong = ears(fakeStart(401, {}).fn, fakeSocket().socket).live();
    await settle();
    expect(await wrong?.finish()).toEqual(fail(EARS_MESSAGES.auth("Hasab")));
    const broke = ears(fakeStart(402, {}).fn, fakeSocket().socket).live();
    await settle();
    expect(await broke?.finish()).toEqual(fail(EARS_MESSAGES.credit("Hasab")));
  });

  it("other live problems leave it to the whole recording", async () => {
    const live = ears(fakeStart(503, {}).fn, fakeSocket().socket).live();
    await settle();
    expect(await live?.finish()).toBeUndefined();
  });

  it("asks for the key first", async () => {
    const e = createEars({
      provider: () => "hasab",
      keyFor: () => undefined,
      whisperUrl: () => Promise.resolve(ok("")),
      localFetch: fetch,
      cloudFetch: fetch,
      connect: () => fakeSocket().socket,
    });
    expect(e.live()).toBeUndefined();
    expect(await e.transcribe(new Int16Array(3))).toEqual(fail(EARS_MESSAGES.noKey("Hasab")));
  });
});

describe("Hasab voice", () => {
  function speak(start = fakeStart(), signal = new AbortController().signal) {
    const f = fakeSocket();
    const reply = createHasabVoice({
      connect: () => f.socket,
      choice: () => ({ language: "amh", speaker: "Selam" }),
    })({ text: "ሰላም", key: KEY, fetch: start.fn, signal });
    return { f, start, reply };
  }

  it("starts speaking with the first samples, at the rate Hasab says", async () => {
    const h = speak();
    await settle();
    h.f.say({ type: "start", sample_rate: 16000, bit_depth: 16, channels: 1 });
    h.f.pcm(Array<number>(1400).fill(1));
    const reply = await h.reply;
    if (reply.kind !== "stream") throw new Error("expected a stream");
    expect(reply.sampleRate).toBe(16000);
    h.f.pcm([2, 2]);
    h.f.say({ type: "end", chunks_sent: 2 });
    const sizes: number[] = [];
    for await (const piece of reply.pieces) sizes.push(piece.length);
    expect(sizes).toEqual([1400, 2]);
    expect(h.f.closed()).toBe(1);
    expect(h.start.calls[0]?.url).toBe("https://api.hasab.ai/api/v1/tts/stream");
    expect(JSON.parse(h.start.calls[0]?.init.body as string)).toEqual({
      text: "ሰላም",
      language: "amh",
      speaker_name: "Selam",
      sample_rate: 22500,
    });
  });

  it("maps a wrong key, no credit and a refusal", async () => {
    expect(await speak(fakeStart(401, {})).reply).toEqual({ kind: "error", error: "auth" });
    expect(await speak(fakeStart(402, {})).reply).toEqual({ kind: "error", error: "credit" });
    const h = speak();
    await settle();
    h.f.say({ type: "error", message: "x" });
    expect(await h.reply).toEqual({ kind: "error", error: "failed" });
  });

  it("stopping closes the socket", async () => {
    const abort = new AbortController();
    const h = speak(fakeStart(), abort.signal);
    await settle();
    abort.abort();
    expect(await h.reply).toEqual({ kind: "error", error: "slow" });
    expect(h.f.closed()).toBeGreaterThan(0);
  });

  it("picks the language from the letters, then from the choice", () => {
    expect(hasabVoiceLanguage("I opened Downloads.", "amh")).toBe("eng");
    expect(hasabVoiceLanguage("ሰላም", "eng")).toBe("amh");
    expect(hasabVoiceLanguage("ሰላም", "tir")).toBe("tir");
    expect(hasabVoiceLanguage("Akkam jirta", "orm")).toBe("orm");
  });
});

describe("streamed playback", () => {
  it("plays pieces back to back, and later rather than in the past after a gap", () => {
    expect(nextPieceAt(10, undefined)).toBeCloseTo(10.35);
    expect(nextPieceAt(10, 10.4)).toBe(10.4);
    expect(nextPieceAt(10, 9)).toBeCloseTo(10.1);
  });

  it("accepts only whole samples, and an empty piece only at the end", () => {
    const piece = { id: 1, sampleRate: 24000, audio: new ArrayBuffer(4), last: false };
    expect(isSpeechPiece(piece)).toBe(true);
    expect(isSpeechPiece({ ...piece, audio: new ArrayBuffer(3) })).toBe(false);
    expect(isSpeechPiece({ ...piece, audio: new ArrayBuffer(0) })).toBe(false);
    expect(isSpeechPiece({ ...piece, audio: new ArrayBuffer(0), last: true })).toBe(true);
    expect(isSpeechPiece({ ...piece, sampleRate: 1 })).toBe(false);
  });
});

describe("the brain's language", () => {
  it("is the chosen one with Hasab, and English with anything else", () => {
    expect(replyLanguageRule("hasab", "hasab", "amh")).toContain("Always answer in Amharic");
    expect(replyLanguageRule("whisper-local", "hasab", "tir")).toContain("in Tigrinya");
    expect(replyLanguageRule("hasab", "off", "orm")).toContain("in Afaan Oromo");
    expect(replyLanguageRule("hasab", "hasab", "eng")).toContain("Always answer in English");
    expect(replyLanguageRule("deepgram", "deepgram", "amh")).toContain("Always answer in English");
    expect(replyLanguageRule("deepgram", "off", "amh")).toContain("Always answer in English");
    // Deepgram's voice only speaks English, whatever Hasab hears.
    expect(replyLanguageRule("hasab", "deepgram", "amh")).toContain("Always answer in English");
  });

  it("reaches Gemini's instructions, before what it knows about the user", async () => {
    let body = "";
    const brain = createBrain({
      provider: () => "gemini",
      keyFor: () => KEY,
      skills: () => [],
      context: () => "The user's name is Sami.",
      languageRule: () => replyLanguageRule("hasab", "hasab", "amh"),
      fetch: (_url, init) => {
        body = init?.body as string;
        return Promise.resolve(new Response("{}"));
      },
    });
    await brain.choose("hello");
    expect(body).toContain("Always answer in Amharic");
    expect(body.indexOf("Always answer")).toBeLessThan(body.indexOf("name is Sami"));
    expect(systemPrompt()).not.toContain("Always answer in");
  });

  it("is told what it can't see or do, so it doesn't make it up", () => {
    expect(systemPrompt()).toContain("You cannot see the screen");
    expect(systemPrompt()).toContain("Never say you did something");
  });

  it("cuts a long Amharic answer at the end of a sentence", () => {
    const cut = cleanReply("ዛሬ የአየር ሁኔታው በጣም ጥሩ ነው። ".repeat(30));
    expect(cut.length).toBeLessThanOrEqual(MAX_REPLY_CHARS);
    expect(cut.endsWith("።")).toBe(true);
  });
});
