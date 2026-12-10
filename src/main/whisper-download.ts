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

// Piper (local voice, v0.2.0): the Windows build from its last GitHub release (the project has
// moved on and ships no newer Windows build; the SHA-256 was taken from the official release file)
// and the en_US john voice from Hugging Face, pinned to the commit that added it.
export const PIPER_SOURCES: readonly WhisperSource[] = [
  {
    file: "en_US-john-medium.onnx",
    url: "https://huggingface.co/rhasspy/piper-voices/resolve/e70533d22ac02da609b7427dd1a8bd5349295e98/en/en_US/john/medium/en_US-john-medium.onnx",
    sha256: "789c6c875726e627ddee93d51d8727859abe9c091c3d141591f4b83c2072e988",
    size: 63_531_379,
  },
  {
    file: "en_US-john-medium.onnx.json",
    url: "https://huggingface.co/rhasspy/piper-voices/resolve/e70533d22ac02da609b7427dd1a8bd5349295e98/en/en_US/john/medium/en_US-john-medium.onnx.json",
    sha256: "af60f177b6b550f3d7a302720c0fb89e7f94a82b5dca464775ef63b1c69ba09a",
    size: 4965,
  },
  {
    file: "piper_windows_amd64.zip",
    url: "https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip",
    sha256: "f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea",
    size: 22_477_236,
    unzip: true,
  },
];

export const PIPER_DOWNLOAD_MESSAGES = {
  offline: "I couldn't download the voice files. Check your connection and try again.",
  mismatch: "The download wasn't what I expected, so I deleted it. Try again later.",
  unpack: "I couldn't unpack the voice files. Try again.",
};

export type WhisperDownloadDeps = {
  dir: string; // models/whisper (or models/piper)
  sources?: readonly WhisperSource[];
  // What to take out of the zip (paths inside it), and the file that shows it is unpacked.
  members?: readonly string[];
  unpacked?: string;
  messages?: typeof WHISPER_DOWNLOAD_MESSAGES;
  // Streams url to file, reporting bytes as they arrive; resolves to the file's SHA-256.
  download: (url: string, file: string, onBytes: (count: number) => void) => Promise<string>;
  // Unpacks the given zip members into a folder, flat.
  extract: (zip: string, members: readonly string[], toDir: string) => Promise<void>;
  onChange: (state: WhisperFiles) => void;
};

export function createWhisperDownload(d: WhisperDownloadDeps) {
  const sources = d.sources ?? WHISPER_SOURCES;
  const messages = d.messages ?? WHISPER_DOWNLOAD_MESSAGES;
  const members = d.members ?? WHISPER_BIN_FILES.map((f) => `Release/${f}`);
  const bin = join(d.dir, "bin");
  const target = (s: WhisperSource) =>
    s.unzip ? join(bin, d.unpacked ?? "whisper-server.exe") : join(d.dir, s.file);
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
        return failWith(messages.offline);
      }
      if (hash !== source.sha256) {
        rmSync(part, { force: true });
        return failWith(messages.mismatch);
      }
      d.onChange(state());

      if (source.unzip) {
        const zip = join(d.dir, source.file);
        renameSync(part, zip);
        try {
          await d.extract(zip, members, bin);
        } catch {
          return failWith(messages.unpack);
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

// Piper's files: the voice next to the folder, and the whole piper folder of the zip (the program,
// its libraries and the espeak-ng data it needs) in bin/.
export function createPiperDownload(
  d: Omit<WhisperDownloadDeps, "sources" | "members" | "unpacked" | "messages">,
) {
  return createWhisperDownload({
    ...d,
    sources: PIPER_SOURCES,
    members: ["piper"],
    unpacked: "piper.exe",
    messages: PIPER_DOWNLOAD_MESSAGES,
  });
}
