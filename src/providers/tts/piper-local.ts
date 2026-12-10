import { encodeWav } from "../../main/wav";
import type { TtsReply } from "./types";

export type PiperFiles = { exe: string; model: string; config: string };

// Runs a fixed program with fixed arguments (never a shell), writes `input` to its standard input
// and resolves to everything it printed. Rejects on a non-zero exit or after the time limit.
export type RunProgram = (
  exe: string,
  args: readonly string[],
  input: string,
  timeoutMs: number,
) => Promise<Uint8Array>;

export const PIPER_TIMEOUT_MS = 20_000;

// The voice's sample rate, from its config file ("audio": { "sample_rate": 22050 }).
export function piperSampleRate(configText: string): number | undefined {
  try {
    const config = JSON.parse(configText) as { audio?: { sample_rate?: unknown } };
    const rate = config.audio?.sample_rate;
    return typeof rate === "number" && Number.isInteger(rate) && rate >= 8000 && rate <= 48000
      ? rate
      : undefined;
  } catch {
    return undefined;
  }
}

// Piper on this computer: nothing leaves the machine. The line to say goes in on standard input
// as one line of text (Piper reads one utterance per line); raw 16-bit samples come back and are
// wrapped in a WAV in memory.
export async function piperSpeak(o: {
  text: string;
  files: PiperFiles;
  sampleRate: number;
  run: RunProgram;
}): Promise<TtsReply> {
  const line = o.text.replace(/[\r\n]+/g, " ").trim();
  if (line === "") return { kind: "error", error: "failed" };
  let raw: Uint8Array;
  try {
    raw = await o.run(
      o.files.exe,
      ["-q", "-m", o.files.model, "-c", o.files.config, "--output_raw"],
      `${line}\n`,
      PIPER_TIMEOUT_MS,
    );
  } catch {
    return { kind: "error", error: "failed" };
  }
  const count = Math.floor(raw.length / 2);
  if (count === 0) return { kind: "error", error: "failed" };
  const samples = new Int16Array(count);
  const view = new DataView(raw.buffer, raw.byteOffset, count * 2);
  for (let i = 0; i < count; i += 1) samples[i] = view.getInt16(i * 2, true);
  return { kind: "audio", audio: encodeWav(samples, o.sampleRate) };
}
