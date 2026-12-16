// Plays Peb's spoken answers in the orb window. One line at a time: a new line or stop() ends the
// one playing. Starts a moment later than asked, so the done sound is heard first. While a line
// plays, `onLevel` gets its loudness every animation frame, and `onQuiet` comes when it stops,
// for the ribbons.
const AFTER_DONE_SOUND_S = 0.35;

const rmsOf = (samples: Float32Array): number => {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / Math.max(1, samples.length));
};

export function createSpeechPlayer(o: {
  onEnded: (id: number) => void;
  onLevel: (rms: number) => void;
  onQuiet: () => void;
}) {
  let context: AudioContext | undefined;
  let analyser: AnalyserNode | undefined;
  let playing: { id: number; source: AudioBufferSourceNode } | undefined;
  let frame: number | undefined;

  const stopLevels = (): void => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    o.onQuiet();
  };

  const followLevels = (node: AnalyserNode): void => {
    const samples = new Float32Array(node.fftSize);
    const tick = (): void => {
      node.getFloatTimeDomainData(samples);
      o.onLevel(rmsOf(samples));
      frame = requestAnimationFrame(tick);
    };
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  };

  const stop = (): void => {
    const was = playing;
    playing = undefined;
    if (was === undefined) return;
    stopLevels();
    was.source.onended = null;
    try {
      was.source.stop();
    } catch {
      // Not started yet: nothing to stop.
    }
    o.onEnded(was.id);
  };

  return {
    play: async (id: number, audio: ArrayBuffer): Promise<void> => {
      stop();
      context ??= new AudioContext();
      const ctx = context;
      try {
        await ctx.resume();
        const buffer = await ctx.decodeAudioData(audio);
        if (analyser === undefined) {
          analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          analyser.connect(ctx.destination);
        }
        const node = analyser;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(node);
        source.onended = () => {
          if (playing?.source !== source) return;
          playing = undefined;
          stopLevels();
          o.onEnded(id);
        };
        playing = { id, source };
        source.start(ctx.currentTime + AFTER_DONE_SOUND_S);
        followLevels(node);
      } catch (error) {
        console.error("Peb could not play its voice", error);
        stopLevels();
        o.onEnded(id);
      }
    },
    stop,
  };
}
