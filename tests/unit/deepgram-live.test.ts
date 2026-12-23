import { describe, expect, it, vi } from "vitest";
import type { LiveSocket } from "../../src/providers/live-socket";
import { openDeepgramLive } from "../../src/providers/stt/deepgram-live";

const KEY = "dg-secret-0123456789";

function fakeSocket() {
  const sent: (string | number)[] = [];
  const socket: LiveSocket = {
    binaryType: "blob",
    readyState: 0,
    send: (data) => {
      sent.push(typeof data === "string" ? data : (data as Uint8Array).byteLength);
    },
    close: () => {
      sent.push("close()");
    },
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
  };
  const open = () => {
    socket.readyState = 1;
    socket.onopen?.();
  };
  const results = (transcript: string, extra: Record<string, unknown> = {}) => {
    socket.onmessage?.({
      data: JSON.stringify({
        type: "Results",
        is_final: true,
        channel: { alternatives: [{ transcript }] },
        ...extra,
      }),
    });
  };
  return { socket, sent, open, results };
}

const samples = (n: number) => new Int16Array(n);

describe("openDeepgramLive", () => {
  it("connects with the key as a subprotocol, never in the URL", () => {
    const f = fakeSocket();
    let url = "";
    let protocols: string[] = [];
    openDeepgramLive({
      key: KEY,
      connect: (u, p) => {
        url = u;
        protocols = p;
        return f.socket;
      },
    });
    expect(url.startsWith("wss://api.deepgram.com/v1/listen?")).toBe(true);
    expect(url).toContain("model=nova-3");
    expect(url).toContain("encoding=linear16");
    expect(url).toContain("sample_rate=16000");
    expect(url).not.toContain(KEY);
    expect(protocols).toEqual(["token", KEY]);
    expect(f.socket.binaryType).toBe("arraybuffer");
  });

  it("holds pieces until the socket opens, then sends them in order", () => {
    const f = fakeSocket();
    const live = openDeepgramLive({ key: KEY, connect: () => f.socket });
    live.push(samples(10));
    live.push(samples(20));
    expect(f.sent).toEqual([]);
    f.open();
    live.push(samples(5));
    expect(f.sent).toEqual([20, 40, 10]);
  });

  it("finishes with every final piece once Deepgram answers the Finalize", async () => {
    const f = fakeSocket();
    const live = openDeepgramLive({ key: KEY, connect: () => f.socket });
    f.open();
    live.push(samples(10));
    f.results("Open my");
    f.results("", { is_final: false });
    const reply = live.finish();
    expect(f.sent).toContain(JSON.stringify({ type: "Finalize" }));
    f.results("downloads folder.", { from_finalize: true });
    expect(await reply).toEqual({ kind: "text", text: "Open my downloads folder." });
    expect(f.sent).toContain(JSON.stringify({ type: "CloseStream" }));
    expect(f.sent.at(-1)).toBe("close()");
  });

  it("shows the words while they are said, and uses only the final ones", async () => {
    const f = fakeSocket();
    const seen: string[] = [];
    let url = "";
    const live = openDeepgramLive({
      key: KEY,
      connect: (u) => {
        url = u;
        return f.socket;
      },
      onWords: (words) => seen.push(words),
    });
    expect(url).toContain("interim_results=true");
    f.open();
    f.results("Open", { is_final: false });
    f.results("Open my dog", { is_final: false });
    f.results("Open my");
    f.results("downloads", { is_final: false });
    expect(seen).toEqual(["Open", "Open my dog", "Open my", "Open my downloads"]);
    const reply = live.finish();
    f.results("downloads.", { from_finalize: true });
    expect(await reply).toEqual({ kind: "text", text: "Open my downloads." });
  });

  it("finishing before the socket opened sends Finalize after the queued audio", async () => {
    const f = fakeSocket();
    const live = openDeepgramLive({ key: KEY, connect: () => f.socket });
    live.push(samples(4));
    const reply = live.finish();
    f.open();
    expect(f.sent.slice(0, 2)).toEqual([8, JSON.stringify({ type: "Finalize" })]);
    f.results("hi", { from_finalize: true });
    expect(await reply).toEqual({ kind: "text", text: "hi" });
  });

  it("a connection that fails is an error, so the caller sends the recording instead", async () => {
    const f = fakeSocket();
    const live = openDeepgramLive({ key: KEY, connect: () => f.socket });
    f.socket.onerror?.();
    expect(await live.finish()).toEqual({ kind: "error", error: "unreachable" });
  });

  it("gives up if the last words never come", async () => {
    vi.useFakeTimers();
    try {
      const f = fakeSocket();
      const live = openDeepgramLive({ key: KEY, connect: () => f.socket, finishMs: 1000 });
      f.open();
      const reply = live.finish();
      await vi.advanceTimersByTimeAsync(1000);
      expect(await reply).toEqual({ kind: "error", error: "slow" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a connect that throws is an error, not a crash", async () => {
    const live = openDeepgramLive({
      key: KEY,
      connect: () => {
        throw new Error("no network");
      },
    });
    live.push(samples(2));
    expect(await live.finish()).toEqual({ kind: "error", error: "unreachable" });
  });
});
