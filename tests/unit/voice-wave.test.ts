import { describe, expect, it } from "vitest";
import { createVoiceWave, WAVE_LAG_FRAMES } from "../../src/orb/voice-wave";

describe("createVoiceWave", () => {
  it("stays still in silence", () => {
    const wave = createVoiceWave();
    expect(wave.step(0)).toEqual({ a: 0, b: 0, c: 0 });
  });

  it("rises with the voice, never past 1, and settles more slowly than it rises", () => {
    const wave = createVoiceWave();
    const up = wave.step(1).a;
    expect(up).toBeGreaterThan(0.3);
    let level = up;
    for (let i = 0; i < 60; i += 1) level = wave.step(1).a;
    expect(level).toBeLessThanOrEqual(1);
    expect(level).toBeGreaterThan(0.95);
    const down = level - wave.step(0).a;
    expect(down).toBeGreaterThan(0);
    expect(down).toBeLessThan(up);
  });

  it("the second and third ribbons follow the first a little later, like a wave", () => {
    const wave = createVoiceWave();
    const first = wave.step(0.2);
    expect(first.a).toBeGreaterThan(0);
    expect(first.b).toBe(0);
    expect(first.c).toBe(0);
    let levels = first;
    for (let i = 0; i < WAVE_LAG_FRAMES; i += 1) levels = wave.step(0.2);
    expect(levels.b).toBeCloseTo(first.a);
    expect(levels.c).toBe(0);
    for (let i = 0; i < WAVE_LAG_FRAMES; i += 1) levels = wave.step(0.2);
    expect(levels.c).toBeCloseTo(first.a);
  });

  it("starts from rest again after a reset", () => {
    const wave = createVoiceWave();
    for (let i = 0; i < 20; i += 1) wave.step(1);
    wave.reset();
    expect(wave.step(0)).toEqual({ a: 0, b: 0, c: 0 });
  });
});
