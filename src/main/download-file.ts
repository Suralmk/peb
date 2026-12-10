import { createHash } from "node:crypto";
import { createWriteStream, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { finished } from "node:stream/promises";

// Streams a download to a file and returns its SHA-256, so the caller can check it against a
// value fixed in the code before using the file. Gives up when no data arrives for stallMs, so a
// dead connection fails with a message instead of hanging.
export async function downloadFile(
  fetch: (url: string, signal: AbortSignal) => Promise<Response>,
  url: string,
  file: string,
  onBytes: (count: number) => void,
  stallMs = 60_000,
): Promise<string> {
  const stall = new AbortController();
  let timer = setTimeout(() => {
    stall.abort();
  }, stallMs);
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stall.abort();
    }, stallMs);
  };
  try {
    return await save(await fetch(url, stall.signal), file, onBytes, alive);
  } finally {
    clearTimeout(timer);
  }
}

async function save(
  response: Response,
  file: string,
  onBytes: (count: number) => void,
  alive: () => void,
): Promise<string> {
  if (!response.ok || response.body === null) {
    throw new Error(`download failed: ${String(response.status)}`);
  }
  mkdirSync(dirname(file), { recursive: true });
  const out = createWriteStream(file);
  const hash = createHash("sha256");
  try {
    // Response bodies are async-iterable in Node; the DOM types call the chunks any.
    const body = response.body as unknown as AsyncIterable<Uint8Array>;
    for await (const chunk of body) {
      alive();
      hash.update(chunk);
      onBytes(chunk.byteLength);
      if (!out.write(chunk)) {
        await new Promise<void>((resolve) => {
          out.once("drain", resolve);
        });
      }
    }
  } finally {
    out.end();
    await finished(out);
  }
  return hash.digest("hex");
}
