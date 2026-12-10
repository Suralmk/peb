import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fail, ok, type Result } from "../shared/result";
import type { WhisperFiles } from "../shared/whisper-files";

// Downloads local Whisper on first use (ADR 0007): whisper.cpp's server from its GitHub release
// and the base English model from Hugging Face, both pinned to a fixed version and SHA-256.
// A file that doesn't match is deleted, never used.

export type WhisperSource = {
  file: string;
  url: string;
  sha256: string;
  size: number;
  unzip?: true;
};

export const WHISPER_SOURCES: readonly WhisperSource[] = [
  {
    file: "ggml-base.en.bin",
    url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.en.bin",
    sha256: "a03779c86df3323075f5e796cb2ce5029f00ec8869eee3fdfb897afe36c6d002",
    size: 147_964_211,
  },
  {
    file: "whisper-bin-x64.zip",
    url: "https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip",
    sha256: "ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b",
    size: 9_168_428,
    unzip: true,
  },
];

// Only the server and the libraries it loads; the rest of the zip is left out.
export const WHISPER_BIN_FILES = [
  "whisper-server.exe",
  "whisper.dll",
  "ggml.dll",
  "ggml-base.dll",
  "ggml-cpu-alderlake.dll",
  "ggml-cpu-cannonlake.dll",
  "ggml-cpu-cascadelake.dll",
  "ggml-cpu-haswell.dll",
  "ggml-cpu-icelake.dll",
  "ggml-cpu-sandybridge.dll",
  "ggml-cpu-skylakex.dll",
  "ggml-cpu-sse42.dll",
  "ggml-cpu-x64.dll",
] as const;

export const WHISPER_DOWNLOAD_MESSAGES = {
  offline: "I couldn't download the speech files. Check your connection and try again.",
  mismatch: "The download wasn't what I expected, so I deleted it. Try again later.",
  unpack: "I couldn't unpack the speech files. Try again.",
};

export type WhisperDownloadDeps = {
  dir: string; // models/whisper
  sources?: readonly WhisperSource[];
  // Streams url to file, reporting bytes as they arrive; resolves to the file's SHA-256.
  download: (url: string, file: string, onBytes: (count: number) => void) => Promise<string>;
  // Unpacks the given zip members into a folder, flat.
  extract: (zip: string, members: readonly string[], toDir: string) => Promise<void>;
  onChange: (state: WhisperFiles) => void;
};

export function createWhisperDownload(d: WhisperDownloadDeps) {
  const sources = d.sources ?? WHISPER_SOURCES;
  const bin = join(d.dir, "bin");
  const target = (s: WhisperSource) =>
    s.unzip ? join(bin, "whisper-server.exe") : join(d.dir, s.file);
  let progress: WhisperFiles | undefined;
  let running: Promise<Result<true>> | undefined;

  const state = (): WhisperFiles => {
    if (progress !== undefined) return progress;
    return sources.every((s) => existsSync(target(s))) ? { kind: "ready" } : { kind: "missing" };
  };
  const set = (next: WhisperFiles | undefined) => {
    progress = next;
    d.onChange(state());
  };

  const run = async (): Promise<Result<true>> => {
    const needed = sources.filter((s) => !existsSync(target(s)));
    const total = needed.reduce((sum, s) => sum + s.size, 0);
    let received = 0;
    set({ kind: "downloading", percent: 0 });
    mkdirSync(d.dir, { recursive: true });

    for (const source of needed) {
      const part = join(d.dir, `${source.file}.part`);
      let hash: string;
      try {
        hash = await d.download(source.url, part, (count) => {
          received += count;
          progress = {
            kind: "downloading",
            percent: Math.min(100, Math.round((received / total) * 100)),
          };
        });
      } catch {
        rmSync(part, { force: true });
        return failWith(WHISPER_DOWNLOAD_MESSAGES.offline);
      }
      if (hash !== source.sha256) {
        rmSync(part, { force: true });
        return failWith(WHISPER_DOWNLOAD_MESSAGES.mismatch);
      }
      d.onChange(state());

      if (source.unzip) {
        const zip = join(d.dir, source.file);
        renameSync(part, zip);
        try {
          await d.extract(
            zip,
            WHISPER_BIN_FILES.map((f) => `Release/${f}`),
            bin,
          );
        } catch {
          return failWith(WHISPER_DOWNLOAD_MESSAGES.unpack);
        } finally {
          rmSync(zip, { force: true });
        }
      } else {
        renameSync(part, join(d.dir, source.file));
      }
    }
    set(undefined);
    return ok(true);
  };

  const failWith = (message: string): Result<true> => {
    set({ kind: "failed", message });
    return fail(message);
  };

  return {
    state,
    start: (): Promise<Result<true>> => {
      running ??= run().finally(() => {
        running = undefined;
      });
      return running;
    },
  };
}
