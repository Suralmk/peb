import { MAX_SPEECH_MS, SAMPLE_RATE } from "../shared/voice";

// A little over the 10 s limit, for the last frames recorded after it.
export const MAX_SPEECH_SAMPLES = (SAMPLE_RATE * (MAX_SPEECH_MS + 500)) / 1000;

// The orb window sends the recorded sentence as 16-bit samples. Anything else is refused.
export function parseSpeechAudio(value: unknown): Int16Array | undefined {
  let bytes: Uint8Array;
  if (value instanceof ArrayBuffer) bytes = new Uint8Array(value);
  else if (ArrayBuffer.isView(value)) {
    bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  } else return undefined;
  if (bytes.byteLength === 0 || bytes.byteLength % 2 !== 0) return undefined;
  if (bytes.byteLength / 2 > MAX_SPEECH_SAMPLES) return undefined;
  // Copied, so the samples are aligned and nobody else holds the buffer.
  return new Int16Array(bytes.slice().buffer);
}
