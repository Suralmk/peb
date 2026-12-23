import { describe, expect, it } from "vitest";
import { parseSpeechAudio, MAX_SPEECH_SAMPLES } from "../../src/main/speech-audio";
import { encodeWav } from "../../src/main/wav";
import {
  createSpeechEnd,
  FRAME_MS,
  normalizeLevel,
  type SpeechVerdict,
} from "../../src/shared/speech-end";
import { SAMPLE_RATE } from "../../src/shared/voice";
import { toAccelerator } from "../../src/shared/shortcut";

describe("encodeWav", () => {
  it("writes a 16 kHz mono 16-bit WAV header followed by the samples", () => {
    const wav = encodeWav(new Int16Array([1, -2, 32767]), 16000);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    const ascii = (at: number) => String.fromCharCode(...wav.slice(at, at + 4));
    expect(wav.byteLength).toBe(44 + 6);
    expect(ascii(0)).toBe("RIFF");
    expect(view.getUint32(4, true)).toBe(36 + 6);
    expect(ascii(8)).toBe("WAVE");
    expect(ascii(12)).toBe("fmt ");
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000); // byte rate
    expect(view.getUint16(32, true)).toBe(2); // block align
    expect(view.getUint16(34, true)).toBe(16); // bits
    expect(ascii(36)).toBe("data");
    expect(view.getUint32(40, true)).toBe(6);
    expect(view.getInt16(44, true)).toBe(1);
    expect(view.getInt16(46, true)).toBe(-2);
    expect(view.getInt16(48, true)).toBe(32767);
  });
});

describe("parseSpeechAudio", () => {
  it("accepts an ArrayBuffer of 16-bit samples", () => {
    const samples = new Int16Array([5, 6, 7, 8]);
    expect(Array.from(parseSpeechAudio(samples.buffer) ?? [])).toEqual([5, 6, 7, 8]);
  });

  it("accepts a typed array view", () => {
    expect(parseSpeechAudio(new Int16Array([1, 2]))?.length).toBe(2);
    expect(parseSpeechAudio(new Uint8Array([1, 0, 2, 0]))?.length).toBe(2);
  });

  it("refuses anything else, odd byte counts, empty and oversized audio", () => {
    expect(parseSpeechAudio("audio")).toBeUndefined();
    expect(parseSpeechAudio([1, 2])).toBeUndefined();
    expect(parseSpeechAudio(undefined)).toBeUndefined();
    expect(parseSpeechAudio(new ArrayBuffer(3))).toBeUndefined();
    expect(parseSpeechAudio(new ArrayBuffer(0))).toBeUndefined();
    expect(parseSpeechAudio(new ArrayBuffer((MAX_SPEECH_SAMPLES + 1) * 2))).toBeUndefined();
    expect(parseSpeechAudio(new ArrayBuffer(MAX_SPEECH_SAMPLES * 2))).toBeDefined();
  });

  it("allows a little more than the 10 s limit at 16 kHz", () => {
    expect(MAX_SPEECH_SAMPLES).toBeGreaterThanOrEqual(SAMPLE_RATE * 10);
    expect(MAX_SPEECH_SAMPLES).toBeLessThanOrEqual(SAMPLE_RATE * 11);
  });
});

// Feeds `ms` of frames at one loudness and returns the verdicts.
function feed(detector: { push: (rms: number) => SpeechVerdict }, rms: number, ms: number) {
  const out: SpeechVerdict[] = [];
  for (let t = 0; t < ms; t += FRAME_MS) out.push(detector.push(rms));
  return out;
}

describe("createSpeechEnd", () => {
  const QUIET = 0.002;
  const VOICE = 0.1;

  it("ends the sentence after 1.5 s of quiet following speech", () => {
    const d = createSpeechEnd();
    feed(d, QUIET, 300);
    expect(feed(d, VOICE, 900)).not.toContain("end");
    const after = feed(d, QUIET, 1600);
    const endAt = after.indexOf("end");
    expect(endAt).toBeGreaterThanOrEqual(Math.floor(1500 / FRAME_MS) - 1);
    expect(endAt).toBeLessThanOrEqual(Math.ceil(1500 / FRAME_MS));
  });

  it("keeps listening through short pauses between words", () => {
    const d = createSpeechEnd();
    feed(d, QUIET, 300);
    feed(d, VOICE, 600);
    expect(feed(d, QUIET, 500)).not.toContain("end");
    expect(feed(d, VOICE, 600)).not.toContain("end");
  });

  it("says no speech after 5 s of quiet", () => {
    const d = createSpeechEnd();
    const verdicts = feed(d, QUIET, 6000);
    const at = verdicts.indexOf("no-speech");
    expect(at).toBeGreaterThan(0);
    expect(at * FRAME_MS).toBeGreaterThanOrEqual(4900);
    expect(at * FRAME_MS).toBeLessThanOrEqual(5100);
  });

  it("ignores a single click", () => {
    const d = createSpeechEnd();
    feed(d, QUIET, 300);
    d.push(0.5);
    expect(feed(d, QUIET, 4000)).not.toContain("end");
  });

  it("stops at 10 s even if the user keeps talking", () => {
    const d = createSpeechEnd();
    feed(d, QUIET, 300);
    const verdicts = feed(d, VOICE, 11_000);
    const at = verdicts.indexOf("end");
    expect(at).toBeGreaterThan(0);
    expect(300 + at * FRAME_MS).toBeLessThanOrEqual(10_050);
  });

  it("hears speech that starts at once, before the room was measured", () => {
    const d = createSpeechEnd();
    feed(d, VOICE, 1200);
    expect(feed(d, QUIET, 1600)).toContain("end");
  });

  // Measured on a real quiet microphone (2026-12-23): room up to 0.008, voice up to 0.07.
  it("keeps listening to a soft voice that started at once, with softer words after", () => {
    const d = createSpeechEnd();
    feed(d, 0.06, 600);
    feed(d, 0.004, 200);
    expect(feed(d, 0.03, 3000)).not.toContain("end");
    expect(feed(d, 0.004, 2000)).toContain("end");
  });

  it("keeps listening through a pause for thought", () => {
    const d = createSpeechEnd();
    feed(d, QUIET, 300);
    feed(d, VOICE, 600);
    expect(feed(d, QUIET, 1300)).not.toContain("end");
    expect(feed(d, VOICE, 600)).not.toContain("end");
  });

  it("a click in the quiet after a sentence doesn't keep it open", () => {
    const d = createSpeechEnd();
    feed(d, QUIET, 300);
    feed(d, VOICE, 600);
    feed(d, QUIET, 1200);
    d.push(0.5);
    expect(feed(d, QUIET, 400)).toContain("end");
  });

  it("works in a noisy room: speech must stand out from the noise", () => {
    const d = createSpeechEnd();
    feed(d, 0.02, 300);
    expect(feed(d, 0.025, 3000)).not.toContain("end");
    feed(d, 0.2, 600);
    expect(feed(d, 0.02, 1600)).toContain("end");
  });
});

describe("toAccelerator", () => {
  it("turns the Settings text into an Electron accelerator", () => {
    expect(toAccelerator("Ctrl + Alt + Space")).toBe("Ctrl+Alt+Space");
    expect(toAccelerator("ctrl+shift+p")).toBe("Ctrl+Shift+P");
    expect(toAccelerator("Alt + F9")).toBe("Alt+F9");
    expect(toAccelerator("Win + Shift + 1")).toBe("Super+Shift+1");
    expect(toAccelerator(" Control + Alt + Enter ")).toBe("Ctrl+Alt+Enter");
  });

  it("refuses shortcuts without a modifier or with unknown keys", () => {
    expect(toAccelerator("Space")).toBeUndefined();
    expect(toAccelerator("Ctrl + Alt")).toBeUndefined();
    expect(toAccelerator("Ctrl + Banana")).toBeUndefined();
    expect(toAccelerator("Ctrl + A + B")).toBeUndefined();
    expect(toAccelerator("")).toBeUndefined();
    expect(toAccelerator("Ctrl + Ctrl + A")).toBeUndefined();
  });
});

describe("normalizeLevel", () => {
  it("raises a quiet recording so its loudest sample reaches 0.9", () => {
    const out = normalizeLevel([new Float32Array([0.05, -0.1]), new Float32Array([0.02])]);
    expect(out[0]?.[0]).toBeCloseTo(0.45);
    expect(out[0]?.[1]).toBeCloseTo(-0.9);
    expect(out[1]?.[0]).toBeCloseTo(0.18);
  });

  it("never raises more than 20 times, so near-silence stays quiet", () => {
    const out = normalizeLevel([new Float32Array([0.001])]);
    expect(out[0]?.[0]).toBeCloseTo(0.02);
  });

  it("leaves a loud recording alone and handles silence", () => {
    expect(Array.from(normalizeLevel([new Float32Array([0.95])])[0] ?? [])).toEqual([
      Math.fround(0.95),
    ]);
    expect(Array.from(normalizeLevel([new Float32Array([0, 0])])[0] ?? [])).toEqual([0, 0]);
  });
});
