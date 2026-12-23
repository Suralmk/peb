import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSpeaker, MAX_SPEECH_WAIT_MS } from "../../src/main/speaker";
import { createVoiceOut, VOICE_OUT_MESSAGES } from "../../src/main/voice-out";
import { deepgramVoice } from "../../src/providers/tts/deepgram";
import { createElevenLabsVoice } from "../../src/providers/tts/elevenlabs";
import { minimaxError, minimaxVoice } from "../../src/providers/tts/minimax";
import { piperSampleRate, piperSpeak } from "../../src/providers/tts/piper-local";
import { pcmPieces } from "../../src/providers/tts/pcm";
import type { TtsInput } from "../../src/providers/tts/types";

const KEY = "dg-secret-0123456789";

type Sent = { url: string; init: RequestInit };

function fakeFetch(...responses: (() => Response)[]) {
  const sent: Sent[] = [];
  let i = 0;
  const fn: typeof fetch = (url, init) => {
    sent.push({ url: url instanceof Request ? url.url : url.toString(), init: init ?? {} });
    const next = responses[Math.min(i, responses.length - 1)];
    i += 1;
    return next === undefined ? Promise.reject(new Error("offline")) : Promise.resolve(next());
  };
  return { fn, sent };
}

const input = (f: typeof fetch, text = "Opened Downloads."): TtsInput => ({
  text,
  key: KEY,
  fetch: f,
  signal: new AbortController().signal,
});
const collect = async (pieces: AsyncIterable<Uint8Array>): Promise<number[][]> => {
  const out: number[][] = [];
  for await (const piece of pieces) out.push([...piece]);
  return out;
};
const noHasab = () => Promise.resolve({ kind: "error", error: "failed" } as const);
const headers = (s: Sent | undefined) => (s?.init.headers ?? {}) as Record<string, string>;
const audio = () => new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 });

describe("Deepgram voice", () => {
  it("asks Aura-2 for raw samples, with the key in a header and only the line in the body", async () => {
    const f = fakeFetch(audio);
    const reply = await deepgramVoice(input(f.fn));
    if (reply.kind !== "stream") throw new Error("expected a stream");
    expect(reply.sampleRate).toBe(24000);
    expect(await collect(reply.pieces)).toEqual([[1, 2, 3, 4]]);
    const url = new URL(f.sent[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe("https://api.deepgram.com/v1/speak");
    expect(url.searchParams.get("model")).toBe("aura-2-thalia-en");
    expect(url.searchParams.get("encoding")).toBe("linear16");
    expect(url.searchParams.get("container")).toBe("none");
    expect(url.searchParams.get("sample_rate")).toBe("24000");
    expect(f.sent[0]?.url).not.toContain(KEY);
    expect(headers(f.sent[0])["authorization"]).toBe(`Token ${KEY}`);
    expect(f.sent[0]?.init.body).toBe(JSON.stringify({ text: "Opened Downloads." }));
  });

  it("maps failures to plain kinds", async () => {
    const at = (status: number) =>
      deepgramVoice(input(fakeFetch(() => new Response("{}", { status })).fn));
    expect(await at(401)).toEqual({ kind: "error", error: "auth" });
    expect(await at(402)).toEqual({ kind: "error", error: "credit" });
    expect(await at(429)).toEqual({ kind: "error", error: "busy" });
    expect(await at(500)).toEqual({ kind: "error", error: "failed" });
    expect(await deepgramVoice(input(fakeFetch().fn))).toEqual({
      kind: "error",
      error: "unreachable",
    });
  });
});

describe("Deepgram voice, streamed", () => {
  it("answers with the first samples while the rest is still being made", async () => {
    let more: ReadableStreamDefaultController<Uint8Array> | undefined;
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
        more = controller;
        controller.enqueue(new Uint8Array(4800));
      },
    });
    const reply = await deepgramVoice(input(fakeFetch(() => new Response(body)).fn));
    if (reply.kind !== "stream") throw new Error("expected a stream");
    const pieces = reply.pieces[Symbol.asyncIterator]();
    expect((await pieces.next()).value).toHaveLength(4800);
    more?.enqueue(new Uint8Array(6000));
    expect((await pieces.next()).value).toHaveLength(6000);
    more?.close();
    expect((await pieces.next()).done).toBe(true);
  });

  it("no audio at all is a failure", async () => {
    const f = fakeFetch(() => new Response(new Uint8Array()));
    expect(await deepgramVoice(input(f.fn))).toEqual({ kind: "error", error: "failed" });
  });
});

describe("pcmPieces", () => {
  it("never splits a 16-bit sample, whatever sizes the network sends", async () => {
    async function* chunks() {
      await Promise.resolve();
      yield new Uint8Array(641).fill(1);
      yield new Uint8Array(1).fill(2);
      yield new Uint8Array(3201).fill(3);
      yield new Uint8Array(5).fill(4);
    }
    const out = await collect(pcmPieces(chunks(), 8000));
    expect(out.every((p) => p.length % 2 === 0)).toBe(true);
    expect(out.flat()).toEqual([
      ...Array<number>(641).fill(1),
      2,
      ...Array<number>(3201).fill(3),
      ...Array<number>(5).fill(4),
    ]);
  });
});

describe("ElevenLabs voice", () => {
  it("finds a premade voice once, then speaks with the flash model", async () => {
    const voices = () =>
      new Response(JSON.stringify({ voices: [{ voice_id: "abc123", name: "A" }] }), {
        status: 200,
      });
    const f = fakeFetch(voices, audio, audio);
    const speak = createElevenLabsVoice();
    expect((await speak(input(f.fn))).kind).toBe("audio");
    expect((await speak(input(f.fn))).kind).toBe("audio");
    expect(f.sent.map((s) => s.url)).toEqual([
      "https://api.elevenlabs.io/v2/voices?category=premade&page_size=10",
      "https://api.elevenlabs.io/v1/text-to-speech/abc123?output_format=mp3_44100_128",
      "https://api.elevenlabs.io/v1/text-to-speech/abc123?output_format=mp3_44100_128",
    ]);
    expect(headers(f.sent[1])["xi-api-key"]).toBe(KEY);
    expect(JSON.parse(f.sent[1]?.init.body as string)).toEqual({
      text: "Opened Downloads.",
      model_id: "eleven_flash_v2_5",
    });
  });

  it("refuses a voice id that isn't plain letters and digits", async () => {
    const voices = () =>
      new Response(JSON.stringify({ voices: [{ voice_id: "../../x" }] }), { status: 200 });
    expect(await createElevenLabsVoice()(input(fakeFetch(voices).fn))).toEqual({
      kind: "error",
      error: "failed",
    });
  });

  it("a wrong key is an auth problem", async () => {
    const f = fakeFetch(() => new Response("{}", { status: 401 }));
    expect(await createElevenLabsVoice()(input(f.fn))).toEqual({ kind: "error", error: "auth" });
  });
});

describe("MiniMax voice", () => {
  it("sends the line with a bearer key and decodes the hex audio", async () => {
    const reply = () =>
      new Response(
        JSON.stringify({ data: { audio: "0aff10", status: 2 }, base_resp: { status_code: 0 } }),
        { status: 200 },
      );
    const f = fakeFetch(reply);
    expect(await minimaxVoice(input(f.fn))).toEqual({
      kind: "audio",
      audio: new Uint8Array([0x0a, 0xff, 0x10]),
    });
    expect(f.sent[0]?.url).toBe("https://api.minimax.io/v1/t2a_v2");
    expect(headers(f.sent[0])["authorization"]).toBe(`Bearer ${KEY}`);
    expect(JSON.parse(f.sent[0]?.init.body as string)).toMatchObject({
      model: "speech-2.8-turbo",
      text: "Opened Downloads.",
      stream: false,
      output_format: "hex",
      voice_setting: { voice_id: "English_Graceful_Lady" },
      audio_setting: { format: "mp3" },
    });
  });

  it("reads MiniMax's own status codes", async () => {
    const reply = () =>
      new Response(JSON.stringify({ base_resp: { status_code: 1004, status_msg: "x" } }), {
        status: 200,
      });
    expect(await minimaxVoice(input(fakeFetch(reply).fn))).toEqual({
      kind: "error",
      error: "auth",
    });
    expect(minimaxError(1008)).toBe("credit");
    expect(minimaxError(1002)).toBe("busy");
    expect(minimaxError(2013)).toBe("failed");
  });

  it("refuses audio that isn't hex", async () => {
    const reply = () =>
      new Response(JSON.stringify({ data: { audio: "zz" }, base_resp: { status_code: 0 } }), {
        status: 200,
      });
    expect(await minimaxVoice(input(fakeFetch(reply).fn))).toEqual({
      kind: "error",
      error: "failed",
    });
  });
});

describe("Piper", () => {
  const files = {
    exe: "C:/m/piper/bin/piper.exe",
    model: "C:/m/v.onnx",
    config: "C:/m/v.onnx.json",
  };

  it("runs piper.exe with fixed arguments, the line on standard input, and wraps a WAV", async () => {
    const calls: { exe: string; args: readonly string[]; input: string }[] = [];
    const reply = await piperSpeak({
      text: "Opened\nDownloads; rm -rf /",
      files,
      sampleRate: 22050,
      run: (exe, args, stdin) => {
        calls.push({ exe, args, input: stdin });
        return Promise.resolve(new Uint8Array([1, 0, 2, 0]));
      },
    });
    expect(calls).toEqual([
      {
        exe: files.exe,
        args: ["-q", "-m", files.model, "-c", files.config, "--output_raw"],
        input: "Opened Downloads; rm -rf /\n",
      },
    ]);
    expect(reply.kind).toBe("audio");
    if (reply.kind !== "audio") return;
    expect(new TextDecoder().decode(reply.audio.slice(0, 4))).toBe("RIFF");
    expect(new DataView(reply.audio.buffer).getUint32(24, true)).toBe(22050);
    expect(reply.audio.length).toBe(44 + 4);
  });

  it("a failed run or no audio is a failure", async () => {
    const base = { text: "hi", files, sampleRate: 22050 };
    expect(await piperSpeak({ ...base, run: () => Promise.reject(new Error("exit 1")) })).toEqual({
      kind: "error",
      error: "failed",
    });
    expect(await piperSpeak({ ...base, run: () => Promise.resolve(new Uint8Array()) })).toEqual({
      kind: "error",
      error: "failed",
    });
  });

  it("reads the sample rate from the voice config", () => {
    expect(piperSampleRate('{"audio":{"sample_rate":22050}}')).toBe(22050);
    expect(piperSampleRate('{"audio":{"sample_rate":"x"}}')).toBeUndefined();
    expect(piperSampleRate("not json")).toBeUndefined();
  });
});

describe("createVoiceOut", () => {
  const piper = {
    files: () => ({ exe: "e", model: "m", config: "c" }),
    exists: () => true,
    readText: () => '{"audio":{"sample_rate":22050}}',
    run: () => Promise.resolve(new Uint8Array([1, 0])),
  };

  it("needs the chosen provider's key", async () => {
    const out = createVoiceOut({
      keyFor: () => undefined,
      cloudFetch: fetch,
      piper,
      hasab: noHasab,
    });
    expect(await out.synthesize("elevenlabs", "hi")).toEqual({
      ok: false,
      error: VOICE_OUT_MESSAGES.noKey("ElevenLabs"),
    });
  });

  it("explains a bad key, but only logs a busy service", async () => {
    const out = (error: "auth" | "busy") =>
      createVoiceOut({
        keyFor: () => "k",
        cloudFetch: fetch,
        piper,
        hasab: noHasab,
        providers: { deepgram: () => Promise.resolve({ kind: "error", error }) },
      });
    expect(await out("auth").synthesize("deepgram", "hi")).toEqual({
      ok: false,
      error: VOICE_OUT_MESSAGES.auth("Deepgram"),
    });
    expect(await out("busy").synthesize("deepgram", "hi")).toMatchObject({
      ok: false,
      quiet: true,
    });
  });

  it("asks for the voice files when Piper's are missing", async () => {
    const out = createVoiceOut({
      keyFor: () => undefined,
      cloudFetch: fetch,
      piper: { ...piper, exists: () => false },
      hasab: noHasab,
    });
    expect(await out.synthesize("piper-local", "hi")).toEqual({
      ok: false,
      error: VOICE_OUT_MESSAGES.piperMissing,
    });
  });

  it("speaks with Piper when its files are there", async () => {
    const out = createVoiceOut({
      keyFor: () => undefined,
      cloudFetch: fetch,
      piper,
      hasab: noHasab,
    });
    expect((await out.synthesize("piper-local", "hi")).ok).toBe(true);
  });
});

describe("createSpeaker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function harness(provider: "off" | "deepgram" = "deepgram", fails?: string) {
    const log: string[] = [];
    const speaker = createSpeaker({
      provider: () => provider,
      synthesize: (_p, text) =>
        Promise.resolve(
          fails === undefined
            ? { ok: true, value: new Uint8Array([text.length]) }
            : { ok: false, error: fails },
        ),
      playPiece: ({ id, audio, last }) =>
        log.push(`piece ${String(id)} ${String(audio.length)}${last ? " last" : ""}`),
      play: (id) => log.push(`play ${String(id)}`),
      stopPlaying: () => log.push("stop"),
      hold: () => log.push("hold"),
      release: () => log.push("release"),
      onProblem: (m) => log.push(`problem ${m}`),
    });
    return { speaker, log };
  }

  it("holds the check while speaking and releases it when the orb says it finished", async () => {
    const h = harness();
    const said = h.speaker.say("Opened Downloads.");
    await vi.advanceTimersByTimeAsync(0);
    expect(h.log).toEqual(["hold", "play 1"]);
    h.speaker.spoken(1);
    await said;
    expect(h.log).toEqual(["hold", "play 1", "release"]);
  });

  it("does nothing when the voice is off", async () => {
    const h = harness("off");
    await h.speaker.say("hi");
    expect(h.log).toEqual([]);
  });

  it("a voice problem is shown and the check is released", async () => {
    const h = harness("deepgram", "Your Deepgram key didn't work.");
    await h.speaker.say("hi");
    expect(h.log).toEqual(["hold", "release", "problem Your Deepgram key didn't work."]);
  });

  it("a newer line stops the older one", async () => {
    const h = harness();
    const first = h.speaker.say("one");
    await vi.advanceTimersByTimeAsync(0);
    const second = h.speaker.say("two");
    await first;
    await vi.advanceTimersByTimeAsync(0);
    h.speaker.spoken(1);
    h.speaker.spoken(2);
    await second;
    expect(h.log).toEqual(["hold", "play 1", "stop", "hold", "play 2", "release"]);
  });

  it("never waits forever for the orb window", async () => {
    const h = harness();
    const said = h.speaker.say("hi");
    await vi.advanceTimersByTimeAsync(MAX_SPEECH_WAIT_MS);
    await said;
    expect(h.log.at(-1)).toBe("release");
  });
});

describe("createSpeaker with a streamed voice", () => {
  function harness() {
    const log: string[] = [];
    let send: ((piece: Uint8Array | Error | undefined) => void) | undefined;
    const next = () =>
      new Promise<Uint8Array | Error | undefined>((resolve) => {
        send = resolve;
      });
    async function* pieces() {
      for (;;) {
        const piece = await next();
        if (piece instanceof Error) throw piece;
        if (piece === undefined) return;
        yield piece;
      }
    }
    const speaker = createSpeaker({
      provider: () => "deepgram",
      synthesize: () =>
        Promise.resolve({
          ok: true,
          value: { sampleRate: 24000, pieces: pieces(), cancel: () => log.push("cancel") },
        }),
      play: () => log.push("play"),
      playPiece: ({ id, audio, last }) =>
        log.push(`piece ${String(id)} ${String(audio.length)}${last ? " last" : ""}`),
      stopPlaying: () => log.push("stop"),
      hold: () => log.push("hold"),
      release: () => log.push("release"),
      onProblem: () => undefined,
    });
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    return {
      speaker,
      log,
      settle,
      send: async (piece: Uint8Array | Error | undefined) => {
        await settle();
        send?.(piece);
        await settle();
      },
    };
  }

  it("passes each piece on as it comes and finishes when the orb has played them", async () => {
    const h = harness();
    const said = h.speaker.say("hello");
    await h.send(new Uint8Array(4));
    expect(h.log).toEqual(["hold", "piece 1 4"]);
    await h.send(new Uint8Array(6));
    await h.send(undefined);
    expect(h.log).toEqual(["hold", "piece 1 4", "piece 1 6", "piece 1 0 last"]);
    h.speaker.spoken(1);
    await said;
    expect(h.log.at(-1)).toBe("release");
  });

  it("stopping closes the stream and sends nothing more", async () => {
    const h = harness();
    const said = h.speaker.say("hello");
    await h.send(new Uint8Array(4));
    h.speaker.stop();
    await said;
    await h.send(new Uint8Array(4));
    expect(h.log).toEqual(["hold", "piece 1 4", "stop", "cancel"]);
  });

  it("a stream that breaks still says what arrived, then ends", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const h = harness();
    const said = h.speaker.say("hello");
    await h.send(new Uint8Array(4));
    await h.send(new Error("lost"));
    expect(h.log.at(-1)).toBe("piece 1 0 last");
    h.speaker.spoken(1);
    await said;
    quiet.mockRestore();
  });
});
