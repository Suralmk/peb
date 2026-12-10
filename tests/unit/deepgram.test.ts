import { describe, expect, it } from "vitest";
import { createEars, EARS_MESSAGES } from "../../src/main/ears";
import { DEEPGRAM_URL, deepgram } from "../../src/providers/stt/deepgram";
import { fail, ok } from "../../src/shared/result";

const KEY = "dg-secret-key-123";
const WAV = new Uint8Array([82, 73, 70, 70, 1, 2]);

function fakeFetch(status: number, body: unknown, opts: { throws?: boolean } = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = ((url: string | URL | Request, init?: RequestInit) => {
    const href = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
    calls.push({ url: href, init: init ?? {} });
    if (opts.throws === true) return Promise.reject(new Error("offline"));
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  }) as typeof fetch;
  return { fetch: f, calls };
}

const reply = (transcript: string) => ({
  results: { channels: [{ alternatives: [{ transcript, confidence: 0.99 }] }] },
});

const input = (f: typeof fetch, signal = new AbortController().signal) => ({
  wav: WAV,
  key: KEY,
  fetch: f,
  signal,
});

describe("deepgram provider", () => {
  it("posts the WAV with the key in a header, never in the URL", async () => {
    const f = fakeFetch(200, reply("Open my downloads folder."));
    expect(await deepgram(input(f.fetch))).toEqual({
      kind: "text",
      text: "Open my downloads folder.",
    });
    const call = f.calls[0];
    expect(call?.url.startsWith(DEEPGRAM_URL)).toBe(true);
    expect(call?.url).toContain("model=nova-3");
    expect(call?.url).not.toContain(KEY);
    expect(call?.init.method).toBe("POST");
    const headers = new Headers(call?.init.headers);
    expect(headers.get("authorization")).toBe(`Token ${KEY}`);
    expect(headers.get("content-type")).toBe("audio/wav");
    expect(new Uint8Array(call?.init.body as ArrayBuffer)).toEqual(WAV);
  });

  it("no words is empty text", async () => {
    expect(await deepgram(input(fakeFetch(200, reply("")).fetch))).toEqual({
      kind: "text",
      text: "",
    });
  });

  it("maps failures to kinds", async () => {
    const kind = async (status: number, body: unknown = {}) =>
      deepgram(input(fakeFetch(status, body).fetch));
    expect(await kind(401)).toEqual({ kind: "error", error: "auth" });
    expect(await kind(403)).toEqual({ kind: "error", error: "auth" });
    expect(await kind(429)).toEqual({ kind: "error", error: "busy" });
    expect(await kind(500)).toEqual({ kind: "error", error: "failed" });
    expect(await kind(200, { results: {} })).toEqual({ kind: "error", error: "failed" });
    expect(await deepgram(input(fakeFetch(0, {}, { throws: true }).fetch))).toEqual({
      kind: "error",
      error: "unreachable",
    });
  });
});

describe("createEars with Deepgram", () => {
  const samples = new Int16Array([1, 2, 3]);
  const make = (o: { key?: string; fetch: typeof fetch }) =>
    createEars({
      provider: () => "deepgram",
      keyFor: () => o.key,
      whisperUrl: () => Promise.reject(new Error("Whisper must not start for Deepgram")),
      localFetch: o.fetch,
      cloudFetch: o.fetch,
    });

  it("sends the recording to Deepgram with the saved key", async () => {
    const f = fakeFetch(200, reply("open spotify"));
    expect(await make({ key: KEY, fetch: f.fetch }).transcribe(samples)).toEqual(
      ok("open spotify"),
    );
    expect(new Headers(f.calls[0]?.init.headers).get("authorization")).toBe(`Token ${KEY}`);
  });

  it("without a key, says so and sends nothing", async () => {
    const f = fakeFetch(200, reply("x"));
    expect(await make({ fetch: f.fetch }).transcribe(samples)).toEqual(
      fail(EARS_MESSAGES.noKey("Deepgram")),
    );
    expect(f.calls).toHaveLength(0);
  });

  it("explains a bad key, a busy service and no connection by name", async () => {
    expect(await make({ key: KEY, fetch: fakeFetch(401, {}).fetch }).transcribe(samples)).toEqual(
      fail(EARS_MESSAGES.auth("Deepgram")),
    );
    expect(await make({ key: KEY, fetch: fakeFetch(429, {}).fetch }).transcribe(samples)).toEqual(
      fail(EARS_MESSAGES.busy("Deepgram")),
    );
    expect(
      await make({ key: KEY, fetch: fakeFetch(0, {}, { throws: true }).fetch }).transcribe(samples),
    ).toEqual(fail(EARS_MESSAGES.unreachableCloud("Deepgram")));
  });
});
