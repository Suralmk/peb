// While Peb speaks, its ribbons swell and settle with its voice (v0.3.0). Each animation frame
// gives the loudness of what is playing; this turns it into three smooth levels, 0 to 1, one per
// ribbon. The second and third follow the first a little later, so the movement ripples outward
// like a wave instead of the three bands jumping together.
export const WAVE_GAIN = 5;
const ATTACK = 0.45;
const RELEASE = 0.12;
// Frames each later ribbon trails the one before it (about 80 ms at 60 frames a second).
export const WAVE_LAG_FRAMES = 5;

export type WaveLevels = { a: number; b: number; c: number };

export function createVoiceWave() {
  let level = 0;
  const past: number[] = [];
  return {
    // `rms`: loudness of the latest audio, samples in -1..1.
    step: (rms: number): WaveLevels => {
      const target = Math.min(1, Math.max(0, rms * WAVE_GAIN));
      level += (target - level) * (target > level ? ATTACK : RELEASE);
      past.unshift(level);
      past.length = Math.min(past.length, WAVE_LAG_FRAMES * 2 + 1);
      return {
        a: level,
        b: past[WAVE_LAG_FRAMES] ?? 0,
        c: past[WAVE_LAG_FRAMES * 2] ?? 0,
      };
    },
    reset: (): void => {
      level = 0;
      past.length = 0;
    },
  };
}
