import type { Settings } from "../shared/settings";

// The done sounds, made with Web Audio: short, soft and calm, so there are no sound files to
// license. Chime: two gentle sine notes. Pop: one short, round blip.
let context: AudioContext | undefined;

function note(ctx: AudioContext, freq: number, start: number, length: number, peak: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

export function playDoneSound(sound: Settings["doneSound"]): void {
  if (sound === "silent") return;
  context ??= new AudioContext();
  const ctx = context;
  void ctx.resume();
  const now = ctx.currentTime + 0.01;
  if (sound === "chime") {
    note(ctx, 880, now, 0.5, 0.12); // A5
    note(ctx, 1318.5, now + 0.11, 0.7, 0.1); // E6
  } else {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.09);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}
