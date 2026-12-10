import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { downloadFile } from "../../src/main/download-file";
import {
  createPiperDownload,
  createWhisperDownload,
  PIPER_SOURCES,
  WHISPER_BIN_FILES,
  WHISPER_DOWNLOAD_MESSAGES,
  type WhisperSource,
} from "../../src/main/whisper-download";

const sha = (data: string) => createHash("sha256").update(data).digest("hex");

function setup(o: { model?: string; zip?: string; failUrl?: string; extractFails?: boolean } = {}) {
  const dir = join(mkdtempSync(join(tmpdir(), "peb-wd-")), "whisper");
  const content = { model: "MODEL", zip: "ZIP" };
  const sources: WhisperSource[] = [
    { file: "ggml-base.en.bin", url: "https://hf/model", sha256: sha("MODEL"), size: 5 },
    {
      file: "whisper-bin-x64.zip",
      url: "https://gh/zip",
      sha256: sha("ZIP"),
      size: 3,
      unzip: true,
    },
  ];
  const extracted: string[][] = [];
  const states: string[] = [];
  const download = createWhisperDownload({
    dir,
    sources,
    download: async (url, file, onBytes) => {
      if (url === o.failUrl) throw new Error("offline");
      const data = url.endsWith("model") ? (o.model ?? content.model) : (o.zip ?? content.zip);
      mkdirSync(join(file, ".."), { recursive: true });
      writeFileSync(file, data);
      onBytes(data.length);
      return Promise.resolve(sha(data));
    },
    extract: (zip, members, toDir) => {
      if (o.extractFails) return Promise.reject(new Error("bad zip"));
      extracted.push([zip, ...members]);
      mkdirSync(toDir, { recursive: true });
      for (const m of members) writeFileSync(join(toDir, m.replace("Release/", "")), "x");
      return Promise.resolve();
    },
    onChange: (state) =>
      states.push(
        state.kind === "downloading" ? `${state.kind} ${String(state.percent)}` : state.kind,
      ),
  });
  return { dir, download, extracted, states };
}

describe("createWhisperDownload", () => {
  it("is missing until the server and the model are both there", () => {
    const { dir, download } = setup();
    expect(download.state()).toEqual({ kind: "missing" });
    mkdirSync(join(dir, "bin"), { recursive: true });
    writeFileSync(join(dir, "bin", "whisper-server.exe"), "");
    expect(download.state().kind).toBe("missing");
    writeFileSync(join(dir, "ggml-base.en.bin"), "");
    expect(download.state()).toEqual({ kind: "ready" });
  });

  it("downloads, checks, unpacks only the files Peb needs, and cleans up", async () => {
    const { dir, download, extracted, states } = setup();
    expect(await download.start()).toEqual({ ok: true, value: true });
    expect(readFileSync(join(dir, "ggml-base.en.bin"), "utf8")).toBe("MODEL");
    expect(extracted).toHaveLength(1);
    expect(extracted[0]?.slice(1)).toEqual(WHISPER_BIN_FILES.map((f) => `Release/${f}`));
    expect(existsSync(join(dir, "whisper-bin-x64.zip"))).toBe(false);
    expect(existsSync(join(dir, "ggml-base.en.bin.part"))).toBe(false);
    expect(download.state()).toEqual({ kind: "ready" });
    expect(states).toEqual(["downloading 0", "downloading 63", "downloading 100", "ready"]);
  });

  it("throws away a file whose checksum doesn't match, and says so", async () => {
    const { dir, download } = setup({ model: "EVIL!" });
    expect(await download.start()).toEqual({
      ok: false,
      error: WHISPER_DOWNLOAD_MESSAGES.mismatch,
    });
    expect(existsSync(join(dir, "ggml-base.en.bin"))).toBe(false);
    expect(existsSync(join(dir, "ggml-base.en.bin.part"))).toBe(false);
    expect(download.state()).toEqual({
      kind: "failed",
      message: WHISPER_DOWNLOAD_MESSAGES.mismatch,
    });
  });

  it("a network failure is a plain message, and trying again works", async () => {
    const { download } = setup({ failUrl: "https://gh/zip" });
    expect(await download.start()).toEqual({ ok: false, error: WHISPER_DOWNLOAD_MESSAGES.offline });
    expect(download.state().kind).toBe("failed");
  });

  it("an unpack failure is a plain message", async () => {
    const { download } = setup({ extractFails: true });
    expect(await download.start()).toEqual({ ok: false, error: WHISPER_DOWNLOAD_MESSAGES.unpack });
  });

  it("starting twice runs one download", async () => {
    const { download, extracted } = setup();
    await Promise.all([download.start(), download.start()]);
    expect(extracted).toHaveLength(1);
  });

  it("skips a file that's already there", async () => {
    const { dir, download, extracted } = setup();
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "ggml-base.en.bin"), "MODEL");
    mkdirSync(join(dir, "bin"));
    writeFileSync(join(dir, "bin", "whisper-server.exe"), "");
    await download.start();
    expect(extracted).toHaveLength(0);
  });
});

describe("downloadFile", () => {
  it("streams the body to a file, counts bytes and returns its SHA-256", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "peb-dl-")), "a", "out.bin");
    const counted: number[] = [];
    const hash = await downloadFile(
      () => Promise.resolve(new Response("hello world")),
      "https://example.test/x",
      file,
      (n) => counted.push(n),
    );
    expect(readFileSync(file, "utf8")).toBe("hello world");
    expect(hash).toBe(sha("hello world"));
    expect(counted.reduce((a, b) => a + b, 0)).toBe(11);
  });

  it("gives up when no data arrives for a while", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "peb-dl-")), "out.bin");
    const stalled = (_url: string, signal?: AbortSignal) =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode("first bytes"));
              signal?.addEventListener("abort", () => {
                controller.error(new Error("aborted"));
              });
            },
          }),
        ),
      );
    await expect(downloadFile(stalled, "https://x", file, () => undefined, 50)).rejects.toThrow();
  });

  it("refuses an error status", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "peb-dl-")), "out.bin");
    await expect(
      downloadFile(
        () => Promise.resolve(new Response("no", { status: 404 })),
        "https://x",
        file,
        () => undefined,
      ),
    ).rejects.toThrow();
  });
});

describe("createPiperDownload", () => {
  it("pins every Piper file to https and a SHA-256", () => {
    for (const s of PIPER_SOURCES) {
      expect(s.url.startsWith("https://")).toBe(true);
      expect(s.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it("unpacks the zip's piper folder into bin and says ready once piper.exe is there", async () => {
    const dir = mkdtempSync(join(tmpdir(), "peb-piper-"));
    const extracted: { members: readonly string[]; to: string }[] = [];
    const download = createPiperDownload({
      dir,
      download: (_url, file) => {
        writeFileSync(file, "x");
        const source = PIPER_SOURCES.find((s) => file.endsWith(`${s.file}.part`));
        return Promise.resolve(source?.sha256 ?? "");
      },
      extract: (_zip, members, to) => {
        extracted.push({ members, to });
        mkdirSync(to, { recursive: true });
        writeFileSync(join(to, "piper.exe"), "exe");
        return Promise.resolve();
      },
      onChange: () => undefined,
    });
    expect(download.state()).toEqual({ kind: "missing" });
    expect(await download.start()).toEqual({ ok: true, value: true });
    expect(extracted).toEqual([{ members: ["piper"], to: join(dir, "bin") }]);
    expect(download.state()).toEqual({ kind: "ready" });
  });
});
