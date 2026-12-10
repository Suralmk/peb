import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVoice, MESSAGE_MS, VOICE_MESSAGES } from "../../src/main/voice";
import { fail, ok, type Result } from "../../src/shared/result";
import type { OrbState } from "../../src/shared/orb";
import type { Pill } from "../../src/shared/voice";
import type { Answer } from "../../src/shared/answer";

function harness(o: {
  transcribe?: () => Promise<Result<string>>;
  ask?: (text: string) => Promise<Answer>;
}) {
  const orb: OrbState[] = [];
  const pills: (Pill | undefined)[] = [];
  const capture: string[] = [];
  const asked: string[] = [];
  const voice = createVoice({
    setOrb: (s) => orb.push(s),
    showPill: (p) => pills.push(p),
    startCapture: () => capture.push("start"),
    stopCapture: () => capture.push("stop"),
    transcribe: o.transcribe ?? (() => Promise.resolve(ok("open downloads"))),
    ask:
      o.ask ??
      ((text) => {
        asked.push(text);
        orb.push("done");
        return Promise.resolve({ ok: true, message: "I opened Downloads." });
      }),
  });
  return { voice, orb, pills, capture, asked };
}

const AUDIO = new Int16Array([1, 2, 3]);

describe("createVoice", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("the shortcut starts listening: orb listens, pill says so, microphone opens", () => {
    const h = harness({});
    h.voice.toggle();
    expect(h.orb).toEqual(["listening"]);
    expect(h.pills).toEqual([{ mode: "listening", text: VOICE_MESSAGES.listening }]);
    expect(h.capture).toEqual(["start"]);
    expect(h.voice.state()).toBe("listening");
  });

  it("a whole spoken request: words shown, request asked, pill hidden when done", async () => {
    const h = harness({});
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.orb).toEqual(["listening", "working", "done"]);
    expect(h.pills).toEqual([
      { mode: "listening", text: VOICE_MESSAGES.listening },
      { mode: "words", text: "open downloads" },
      undefined,
    ]);
    expect(h.asked).toEqual(["open downloads"]);
    expect(h.voice.state()).toBe("idle");
  });

  it("pressing the shortcut again while listening stops the microphone early", () => {
    const h = harness({});
    h.voice.toggle();
    h.voice.toggle();
    expect(h.capture).toEqual(["start", "stop"]);
  });

  it("the shortcut does nothing while a request is being worked on", async () => {
    let finish: (r: Result<string>) => void = () => undefined;
    const h = harness({ transcribe: () => new Promise((r) => (finish = r)) });
    h.voice.toggle();
    const done = h.voice.audio(AUDIO);
    h.voice.toggle();
    expect(h.capture).toEqual(["start"]);
    finish(ok("open downloads"));
    await done;
  });

  it("audio that arrives when not listening is ignored", async () => {
    const h = harness({});
    await h.voice.audio(AUDIO);
    expect(h.orb).toEqual([]);
    expect(h.asked).toEqual([]);
  });

  it("nothing heard: idle again, pill says so, then hides", () => {
    const h = harness({});
    h.voice.toggle();
    h.voice.problem("no-speech");
    expect(h.orb).toEqual(["listening", "idle"]);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: VOICE_MESSAGES.noSpeech });
    vi.advanceTimersByTime(MESSAGE_MS);
    expect(h.pills.at(-1)).toBeUndefined();
    expect(h.voice.state()).toBe("idle");
  });

  it("a microphone problem is explained", () => {
    const h = harness({});
    h.voice.toggle();
    h.voice.problem("mic");
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: VOICE_MESSAGES.mic });
  });

  it("an ears failure shows the ears' message and asks nothing", async () => {
    const h = harness({ transcribe: () => Promise.resolve(fail("Whisper didn't start.")) });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.asked).toEqual([]);
    expect(h.orb.at(-1)).toBe("idle");
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: "Whisper didn't start." });
  });

  it("no words in the audio: says it didn't catch that", async () => {
    const h = harness({ transcribe: () => Promise.resolve(ok("")) });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.asked).toEqual([]);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: VOICE_MESSAGES.notCaught });
  });

  it("a request that fails shows its own plain message", async () => {
    const h = harness({
      ask: () => Promise.resolve({ ok: false, message: "I couldn't find that folder." }),
    });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: "I couldn't find that folder." });
  });

  it("Peb's own answer stays in the pill long enough to read, then hides", async () => {
    const reply = "Fifteen percent of eighty is twelve. Anything else I can help with today?";
    const h = harness({ ask: () => Promise.resolve({ ok: true, message: reply, reply: true }) });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: reply });
    vi.advanceTimersByTime(MESSAGE_MS);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: reply });
    vi.advanceTimersByTime(reply.length * 60);
    expect(h.pills.at(-1)).toBeUndefined();
  });

  it("live ears: pieces go up while listening, and their words are used", async () => {
    const pushed: number[] = [];
    let transcribed = false;
    const voice = createVoice({
      setOrb: () => undefined,
      showPill: () => undefined,
      startCapture: () => undefined,
      stopCapture: () => undefined,
      transcribe: () => {
        transcribed = true;
        return Promise.resolve(ok("from the upload"));
      },
      live: () => ({
        push: (samples) => pushed.push(samples.length),
        finish: () => Promise.resolve(ok("open downloads")),
        cancel: () => undefined,
      }),
      ask: (text) => Promise.resolve({ ok: true, message: `did ${text}` }),
    });
    voice.toggle();
    voice.chunk(new Int16Array(160));
    voice.chunk(new Int16Array(160));
    await voice.audio(AUDIO);
    expect(pushed).toEqual([160, 160]);
    expect(transcribed).toBe(false);
  });

  it("live ears that fail fall back to sending the whole sentence", async () => {
    const asked: string[] = [];
    const voice = createVoice({
      setOrb: () => undefined,
      showPill: () => undefined,
      startCapture: () => undefined,
      stopCapture: () => undefined,
      transcribe: () => Promise.resolve(ok("from the upload")),
      live: () => ({
        push: () => undefined,
        finish: () => Promise.resolve(undefined),
        cancel: () => undefined,
      }),
      ask: (text) => {
        asked.push(text);
        return Promise.resolve({ ok: true, message: "ok" });
      },
    });
    voice.toggle();
    await voice.audio(AUDIO);
    expect(asked).toEqual(["from the upload"]);
  });

  it("listening again stops Peb speaking and closes a live session", () => {
    let listened = 0;
    let cancelled = 0;
    const voice = createVoice({
      setOrb: () => undefined,
      showPill: () => undefined,
      startCapture: () => undefined,
      stopCapture: () => undefined,
      transcribe: () => Promise.resolve(ok("x")),
      live: () => ({
        push: () => undefined,
        finish: () => Promise.resolve(undefined),
        cancel: () => (cancelled += 1),
      }),
      onListen: () => (listened += 1),
      ask: () => Promise.resolve({ ok: true, message: "ok" }),
    });
    voice.toggle();
    voice.problem("no-speech");
    expect(listened).toBe(1);
    expect(cancelled).toBe(1);
  });

  it("a new request clears an old message's timer", async () => {
    const h = harness({ transcribe: () => Promise.resolve(ok("")) });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    vi.advanceTimersByTime(MESSAGE_MS - 100);
    h.voice.toggle();
    vi.advanceTimersByTime(200);
    expect(h.pills.at(-1)).toEqual({ mode: "listening", text: VOICE_MESSAGES.listening });
  });

  it("a thrown error never leaves the orb stuck", async () => {
    const h = harness({ transcribe: () => Promise.reject(new Error("boom")) });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.orb.at(-1)).toBe("idle");
    expect(h.voice.state()).toBe("idle");
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: VOICE_MESSAGES.failed });
  });
});
