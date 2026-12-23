import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createVoice,
  FOLLOW_UP_DELAY_MS,
  isGoodbye,
  MAX_FOLLOW_UPS,
  MESSAGE_MS,
  VOICE_MESSAGES,
} from "../../src/main/voice";
import { fail, ok, type Result } from "../../src/shared/result";
import type { OrbState } from "../../src/shared/orb";
import { isPill, type Pill } from "../../src/shared/voice";
import { MAX_ANSWER_CHARS, type Answer } from "../../src/shared/answer";
import { DEFAULT_SETTINGS, validateSettings } from "../../src/shared/settings";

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

describe("follow-up listening (v0.3.0)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function followHarness(o: {
    words?: string[];
    answer?: Answer;
    enabled?: () => boolean;
    speech?: () => Promise<void>;
  }) {
    const orb: OrbState[] = [];
    const pills: (Pill | undefined)[] = [];
    const capture: string[] = [];
    const asked: string[] = [];
    const words = [...(o.words ?? ["what's the time?"])];
    const voice = createVoice({
      setOrb: (s) => orb.push(s),
      showPill: (p) => pills.push(p),
      startCapture: () => capture.push("start"),
      stopCapture: () => capture.push("stop"),
      transcribe: () => Promise.resolve(ok(words.shift() ?? "")),
      ask: (text) => {
        asked.push(text);
        return Promise.resolve(o.answer ?? { ok: true, message: "It's nine.", reply: true });
      },
      followUp: {
        enabled: o.enabled ?? (() => true),
        speechDone: o.speech ?? (() => Promise.resolve()),
      },
    });
    return { voice, orb, pills, capture, asked };
  }

  // Lets the speechDone promise settle, then runs the follow-up delay.
  const afterAnswer = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(FOLLOW_UP_DELAY_MS);
  };

  it("listens again after answering, keeping the answer in the pill", async () => {
    const h = followHarness({});
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.voice.state()).toBe("idle");
    await afterAnswer();
    expect(h.voice.state()).toBe("listening");
    expect(h.capture).toEqual(["start", "start"]);
    expect(h.orb.at(-1)).toBe("listening");
    expect(h.pills.at(-1)).toEqual({ mode: "listening", text: "It's nine." });
  });

  it("after a task done, the follow-up pill just says it's listening", async () => {
    const h = followHarness({ answer: { ok: true, message: "Opened Downloads." } });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await afterAnswer();
    expect(h.pills.at(-1)).toEqual({ mode: "listening", text: VOICE_MESSAGES.listening });
  });

  it("waits until Peb has finished speaking before it listens", async () => {
    let finish: () => void = () => undefined;
    const h = followHarness({ speech: () => new Promise((r) => (finish = r)) });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(h.capture).toEqual(["start"]);
    finish();
    await afterAnswer();
    expect(h.capture).toEqual(["start", "start"]);
  });

  it("carries the conversation on: the follow-up is asked like the first", async () => {
    const h = followHarness({ words: ["what's the time?", "and the date?"] });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await afterAnswer();
    await h.voice.audio(AUDIO);
    expect(h.asked).toEqual(["what's the time?", "and the date?"]);
  });

  it("silence in a follow-up ends it quietly, without a message", async () => {
    const h = followHarness({});
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await afterAnswer();
    h.voice.problem("no-speech");
    expect(h.voice.state()).toBe("idle");
    expect(h.orb.at(-1)).toBe("idle");
    expect(h.pills.at(-1)).toBeUndefined();
    await afterAnswer();
    expect(h.capture).toEqual(["start", "start"]);
  });

  it("a goodbye or nothing caught in a follow-up ends it without asking the brain", async () => {
    for (const second of ["That's all, thanks.", ""]) {
      const h = followHarness({ words: ["hi", second] });
      h.voice.toggle();
      await h.voice.audio(AUDIO);
      await afterAnswer();
      await h.voice.audio(AUDIO);
      expect(h.asked).toEqual(["hi"]);
      expect(h.orb.at(-1)).toBe("idle");
      expect(h.pills.at(-1)).toBeUndefined();
    }
  });

  it("a goodbye as the first request still goes to the brain", async () => {
    const h = followHarness({ words: ["thanks"] });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.asked).toEqual(["thanks"]);
  });

  it("does not listen again when switched off or the orb can't be seen", async () => {
    const h = followHarness({ enabled: () => false });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await afterAnswer();
    expect(h.capture).toEqual(["start"]);
    expect(h.voice.state()).toBe("idle");
  });

  it("the shortcut during the wait wins, and no second follow-up starts", async () => {
    const h = followHarness({});
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    h.voice.toggle();
    expect(h.capture).toEqual(["start", "start"]);
    await afterAnswer();
    expect(h.capture).toEqual(["start", "start"]);
  });

  it("stops after a run of follow-ups, until the shortcut again", async () => {
    const h = followHarness({ words: Array.from({ length: 20 }, () => "tell me more") });
    h.voice.toggle();
    for (let i = 0; i <= MAX_FOLLOW_UPS; i += 1) {
      await h.voice.audio(AUDIO);
      await afterAnswer();
    }
    expect(h.capture.length).toBe(1 + MAX_FOLLOW_UPS);
    expect(h.voice.state()).toBe("idle");
  });

  it("does not touch the orb after an answer: the answer path settles it", async () => {
    const h = followHarness({ answer: { ok: false, message: "I couldn't find that folder." } });
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    expect(h.orb).toEqual(["listening", "working"]);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: "I couldn't find that folder." });
  });
});

describe("settings: keep listening", () => {
  it("is on by default and must be true or false", () => {
    expect(DEFAULT_SETTINGS.followUp).toBe(true);
    expect(validateSettings({ ...DEFAULT_SETTINGS, followUp: "yes" }).ok).toBe(false);
  });
});

describe("isGoodbye", () => {
  it("knows the usual ways to end, in any case and punctuation", () => {
    for (const words of ["That's all.", "no thanks", "Goodbye!", "Thank you, Peb.", "never mind"])
      expect(isGoodbye(words)).toBe(true);
  });

  it("is not fooled by real requests", () => {
    for (const words of ["no music please", "thanks, now open Spotify", "stop the music"])
      expect(isGoodbye(words)).toBe(false);
  });
});

describe("live words in the pill", () => {
  it("shows the words while they are said, and none after the sentence is settled", async () => {
    const pills: (Pill | undefined)[] = [];
    let onWords: (words: string) => void = () => undefined;
    const voice = createVoice({
      setOrb: () => undefined,
      showPill: (p) => pills.push(p),
      startCapture: () => undefined,
      stopCapture: () => undefined,
      transcribe: () => Promise.resolve(ok("unused")),
      live: (show) => {
        onWords = show;
        return {
          push: () => undefined,
          finish: () => Promise.resolve(ok("open downloads")),
          cancel: () => undefined,
        };
      },
      ask: () => Promise.resolve({ ok: true, message: "I opened Downloads." }),
    });
    voice.toggle();
    onWords("open");
    onWords("open down");
    expect(pills.slice(1)).toEqual([
      { mode: "words", text: "open" },
      { mode: "words", text: "open down" },
    ]);
    await voice.audio(AUDIO);
    const settled = pills.length;
    onWords("late");
    expect(pills).toHaveLength(settled);
  });
});

describe("pill text", () => {
  it("carries the longest answer whole", () => {
    expect(isPill({ mode: "message", text: "a".repeat(MAX_ANSWER_CHARS) })).toBe(true);
  });
});

describe("an answer in the pill", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function answered() {
    const pills: (Pill | undefined)[] = [];
    let finishSpeaking: () => void = () => undefined;
    const speech = new Promise<void>((resolve) => {
      finishSpeaking = resolve;
    });
    const voice = createVoice({
      setOrb: () => undefined,
      showPill: (p) => pills.push(p),
      startCapture: () => undefined,
      stopCapture: () => undefined,
      transcribe: () => Promise.resolve(ok("hello")),
      ask: () => Promise.resolve({ ok: true, message: "Hi there.", reply: true }),
      followUp: { enabled: () => false, speechDone: () => speech },
    });
    return {
      voice,
      pills,
      finishSpeaking: () => {
        finishSpeaking();
      },
    };
  }

  it("stays until Peb has finished saying it", async () => {
    const h = answered();
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await vi.advanceTimersByTimeAsync(MESSAGE_MS * 5);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: "Hi there." });
    h.finishSpeaking();
    await vi.advanceTimersByTimeAsync(0);
    expect(h.pills.at(-1)).toBeUndefined();
  });

  it("stays long enough to read when the voice ends first", async () => {
    const h = answered();
    h.finishSpeaking();
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await vi.advanceTimersByTimeAsync(MESSAGE_MS - 1);
    expect(h.pills.at(-1)).toEqual({ mode: "message", text: "Hi there." });
    await vi.advanceTimersByTimeAsync(1);
    expect(h.pills.at(-1)).toBeUndefined();
  });

  it("an old answer's end never hides the next request", async () => {
    const h = answered();
    h.voice.toggle();
    await h.voice.audio(AUDIO);
    await vi.advanceTimersByTimeAsync(MESSAGE_MS);
    h.voice.toggle();
    h.finishSpeaking();
    await vi.advanceTimersByTimeAsync(0);
    expect(h.pills.at(-1)).toEqual({ mode: "listening", text: VOICE_MESSAGES.listening });
  });
});
