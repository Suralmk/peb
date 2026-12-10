import { describe, expect, it } from "vitest";
import { createEars, EARS_MESSAGES } from "../../src/main/ears";
import {
  createWhisperServer,
  WHISPER_MESSAGES,
  whisperServerArgs,
  type WhisperServerDeps,
} from "../../src/main/capabilities/whisper-server";
import { cleanTranscript, createWhisperLocal } from "../../src/providers/stt/whisper-local";
import { ok, fail } from "../../src/shared/result";

const WAV = new Uint8Array([82, 73, 70, 70]);

function fakeFetch(status: number, body: unknown, opts: { throws?: boolean } = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = ((url: string | URL | Request, init?: RequestInit) => {
    const href = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
    calls.push({ url: href, init: init ?? {} });
    if (opts.throws === true) return Promise.reject(new Error("ECONNREFUSED"));
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  }) as typeof fetch;
  return { fetch: f, calls };
}

const input = (f: typeof fetch, signal = new AbortController().signal) => ({
  wav: WAV,
  key: "",
  fetch: f,
  signal,
});

describe("cleanTranscript", () => {
  it("drops Whisper's sound tags and extra spaces", () => {
    expect(cleanTranscript(" Open my downloads folder. ")).toBe("Open my downloads folder.");
    expect(cleanTranscript("[BLANK_AUDIO]")).toBe("");
    expect(cleanTranscript("(keyboard clicking) open spotify")).toBe("open spotify");
    expect(cleanTranscript("*music*  open\n spotify")).toBe("open spotify");
  });

  it("drops the filler words Whisper makes up for silence", () => {
    expect(cleanTranscript("you")).toBe("");
    expect(cleanTranscript(" You. ")).toBe("");
    expect(cleanTranscript("Thank you.")).toBe("");
    expect(cleanTranscript("Thanks for watching!")).toBe("");
    expect(cleanTranscript("Open YouTube.")).toBe("Open YouTube.");
    expect(cleanTranscript("thank you, open spotify")).toBe("thank you, open spotify");
  });
});

describe("whisper-local provider", () => {
  it("posts the WAV to the local server's /inference and reads the text", async () => {
    const f = fakeFetch(200, { text: " Open my downloads folder.\n" });
    const reply = await createWhisperLocal("http://127.0.0.1:5123")(input(f.fetch));
    expect(reply).toEqual({ kind: "text", text: "Open my downloads folder." });
    expect(f.calls[0]?.url).toBe("http://127.0.0.1:5123/inference");
    expect(f.calls[0]?.init.method).toBe("POST");
    const form = f.calls[0]?.init.body;
    expect(form).toBeInstanceOf(FormData);
    const fd = form as FormData;
    expect(fd.get("response_format")).toBe("json");
    expect(fd.get("temperature")).toBe("0");
    const file = fd.get("file");
    expect(file).toBeInstanceOf(Blob);
    expect(new Uint8Array(await (file as Blob).arrayBuffer())).toEqual(WAV);
  });

  it("an empty transcript is text, not an error", async () => {
    const f = fakeFetch(200, { text: "[BLANK_AUDIO]" });
    expect(await createWhisperLocal("http://127.0.0.1:1")(input(f.fetch))).toEqual({
      kind: "text",
      text: "",
    });
  });

  it("maps failures to kinds", async () => {
    const local = createWhisperLocal("http://127.0.0.1:1");
    expect(await local(input(fakeFetch(500, {}).fetch))).toEqual({
      kind: "error",
      error: "failed",
    });
    expect(await local(input(fakeFetch(200, { nope: 1 }).fetch))).toEqual({
      kind: "error",
      error: "failed",
    });
    expect(await local(input(fakeFetch(0, {}, { throws: true }).fetch))).toEqual({
      kind: "error",
      error: "unreachable",
    });
    const aborted = new AbortController();
    aborted.abort();
    expect(await local(input(fakeFetch(0, {}, { throws: true }).fetch, aborted.signal))).toEqual({
      kind: "error",
      error: "slow",
    });
  });
});

describe("whisperServerArgs", () => {
  it("passes the model, loopback host, port, English and threads as separate arguments", () => {
    expect(whisperServerArgs("C:\\m\\ggml-base.en.bin", 5123, 4)).toEqual([
      "-m",
      "C:\\m\\ggml-base.en.bin",
      "--host",
      "127.0.0.1",
      "--port",
      "5123",
      "-l",
      "en",
      "-t",
      "4",
    ]);
  });
});

function serverDeps(over: Partial<WhisperServerDeps> = {}) {
  const spawned: { exe: string; args: string[] }[] = [];
  let killed = 0;
  let exitHandler: (() => void) | undefined;
  const deps: WhisperServerDeps = {
    files: () => ({ exe: "C:\\w\\whisper-server.exe", model: "C:\\w\\ggml-base.en.bin" }),
    exists: () => true,
    freePort: () => Promise.resolve(5123),
    threads: () => 4,
    spawn: (exe, args) => {
      spawned.push({ exe, args });
      return {
        kill: () => {
          killed += 1;
        },
        onExit: (fn) => {
          exitHandler = fn;
        },
      };
    },
    probe: () => Promise.resolve(true),
    wait: () => Promise.resolve(),
    readyTimeoutMs: 1000,
    ...over,
  };
  return {
    deps,
    spawned,
    killed: () => killed,
    exit: () => {
      exitHandler?.();
    },
  };
}

describe("createWhisperServer", () => {
  it("starts once, on first use, and hands back its loopback URL", async () => {
    const h = serverDeps();
    const server = createWhisperServer(h.deps);
    expect(h.spawned).toHaveLength(0);
    expect(await server.url()).toEqual(ok("http://127.0.0.1:5123"));
    expect(await server.url()).toEqual(ok("http://127.0.0.1:5123"));
    expect(h.spawned).toHaveLength(1);
    expect(h.spawned[0]?.exe).toBe("C:\\w\\whisper-server.exe");
    expect(h.spawned[0]?.args).toEqual(whisperServerArgs("C:\\w\\ggml-base.en.bin", 5123, 4));
  });

  it("starts only one server when asked twice at once", async () => {
    const h = serverDeps();
    const server = createWhisperServer(h.deps);
    const [a, b] = await Promise.all([server.url(), server.url()]);
    expect(a).toEqual(b);
    expect(h.spawned).toHaveLength(1);
  });

  it("says so plainly when the files are missing, and starts nothing", async () => {
    const h = serverDeps({ exists: () => false });
    expect(await createWhisperServer(h.deps).url()).toEqual(fail(WHISPER_MESSAGES.missing));
    expect(h.spawned).toHaveLength(0);
  });

  it("gives up and stops the process when it never becomes ready", async () => {
    let now = 0;
    const h = serverDeps({
      probe: () => Promise.resolve(false),
      wait: (ms) => {
        now += ms;
        return Promise.resolve();
      },
      readyTimeoutMs: 1000,
    });
    expect(await createWhisperServer(h.deps).url()).toEqual(fail(WHISPER_MESSAGES.notStarted));
    expect(h.killed()).toBe(1);
    expect(now).toBeGreaterThanOrEqual(1000);
  });

  it("starts again if the server exited", async () => {
    const h = serverDeps();
    const server = createWhisperServer(h.deps);
    await server.url();
    h.exit();
    await server.url();
    expect(h.spawned).toHaveLength(2);
  });

  it("stop kills the running server", async () => {
    const h = serverDeps();
    const server = createWhisperServer(h.deps);
    await server.url();
    server.stop();
    expect(h.killed()).toBe(1);
  });
});

describe("createEars", () => {
  const samples = new Int16Array([1, 2, 3]);

  it("local Whisper: gets the server, sends a WAV, returns the words", async () => {
    const f = fakeFetch(200, { text: "open spotify" });
    const ears = createEars({
      provider: () => "whisper-local",
      whisperUrl: () => Promise.resolve(ok("http://127.0.0.1:5123")),
      keyFor: () => undefined,
      localFetch: f.fetch,
      cloudFetch: f.fetch,
    });
    expect(await ears.transcribe(samples)).toEqual(ok("open spotify"));
    const body = f.calls[0]?.init.body as FormData;
    const wav = new Uint8Array(await (body.get("file") as Blob).arrayBuffer());
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(wav.byteLength).toBe(44 + samples.length * 2);
  });

  it("passes on the server's own problem", async () => {
    const ears = createEars({
      provider: () => "whisper-local",
      whisperUrl: () => Promise.resolve(fail(WHISPER_MESSAGES.missing)),
      keyFor: () => undefined,
      localFetch: fakeFetch(200, {}).fetch,
      cloudFetch: fakeFetch(200, {}).fetch,
    });
    expect(await ears.transcribe(samples)).toEqual(fail(WHISPER_MESSAGES.missing));
  });

  it("explains failures in plain words", async () => {
    const make = (f: typeof fetch) =>
      createEars({
        provider: () => "whisper-local",
        whisperUrl: () => Promise.resolve(ok("http://127.0.0.1:5123")),
        keyFor: () => undefined,
        localFetch: f,
        cloudFetch: f,
      });
    expect(await make(fakeFetch(500, {}).fetch).transcribe(samples)).toEqual(
      fail(EARS_MESSAGES.failed),
    );
    expect(await make(fakeFetch(0, {}, { throws: true }).fetch).transcribe(samples)).toEqual(
      fail(EARS_MESSAGES.unreachable),
    );
  });

  it("cloud ears are not ready yet and say so, without sending anything", async () => {
    const f = fakeFetch(200, { text: "x" });
    const ears = createEars({
      provider: () => "openai",
      whisperUrl: () => Promise.resolve(ok("http://127.0.0.1:5123")),
      keyFor: () => undefined,
      localFetch: f.fetch,
      cloudFetch: f.fetch,
    });
    expect(await ears.transcribe(samples)).toEqual(fail(EARS_MESSAGES.cloudNotReady));
    expect(f.calls).toHaveLength(0);
  });
});
