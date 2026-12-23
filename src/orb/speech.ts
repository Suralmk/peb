import { FIRST_PIECE_DELAY_S, nextPieceAt } from "../shared/speech-schedule";
import type { SpeechPiece } from "../shared/voice";

// Plays Peb's spoken answers in the orb window: a complete file, or a line that arrives in pieces
// and plays while the rest is still coming (v0.3.2). One line at a time: a new line or stop() ends
// the one playing. Starts a moment later than asked, so the done sound is heard first. While a
// line plays, `onLevel` gets its loudness every animation frame, and `onQuiet` comes when it
// stops, for the ribbons.

const rmsOf = (samples: Float32Array): number => {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / Math.max(1, samples.length));
};

type Line = {
  id: number;
  // Scheduled and not finished yet.
  sources: Set<AudioBufferSourceNode>;
  playedUntil: number | undefined;
  // Nothing more is coming.
  complete: boolean;
};

export function createSpeechPlayer(o: {
  onEnded: (id: number) => void;
  onLevel: (rms: number) => void;
  onQuiet: () => void;
}) {
  let context: AudioContext | undefined;
  let analyser: AnalyserNode | undefined;
  let playing: Line | undefined;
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

  const output = (): { ctx: AudioContext; node: AnalyserNode } => {
    context ??= new AudioContext();
    if (analyser === undefined) {
      analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.connect(context.destination);
    }
    return { ctx: context, node: analyser };
  };

  const end = (line: Line): void => {
    if (playing !== line) return;
    playing = undefined;
    stopLevels();
    for (const source of line.sources) {
      source.onended = null;
      source.stop();
    }
    o.onEnded(line.id);
  };
  const stop = (): void => {
    if (playing !== undefined) end(playing);
  };

  const begin = (id: number): Line => {
    stop();
    const line: Line = { id, sources: new Set(), playedUntil: undefined, complete: false };
    playing = line;
    return line;
  };

  const schedule = (line: Line, buffer: AudioBuffer, at: number): void => {
    const { ctx, node } = output();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(node);
    source.onended = () => {
      line.sources.delete(source);
      if (line.complete && line.sources.size === 0) end(line);
    };
    line.sources.add(source);
    source.start(at);
    line.playedUntil = at + buffer.duration;
    if (frame === undefined) followLevels(node);
  };

  const failed = (line: Line, error: unknown): void => {
    console.error("Peb could not play its voice", error);
    end(line);
  };

  return {
    play: async (id: number, audio: ArrayBuffer): Promise<void> => {
      const line = begin(id);
      try {
        const { ctx } = output();
        await ctx.resume();
        const buffer = await ctx.decodeAudioData(audio);
        if (playing !== line) return;
        line.complete = true;
        schedule(line, buffer, ctx.currentTime + FIRST_PIECE_DELAY_S);
      } catch (error) {
        failed(line, error);
      }
    },

    // Main sends no more pieces of a line once it has stopped it.
    playPiece: (piece: SpeechPiece): void => {
      const line = playing?.id === piece.id ? playing : begin(piece.id);
      try {
        const { ctx } = output();
        if (ctx.state === "suspended") void ctx.resume();
        if (piece.audio.byteLength > 0) {
          const view = new DataView(piece.audio);
          const buffer = ctx.createBuffer(1, piece.audio.byteLength / 2, piece.sampleRate);
          const samples = buffer.getChannelData(0);
          for (let i = 0; i < samples.length; i += 1) {
            samples[i] = view.getInt16(i * 2, true) / 32768;
          }
          schedule(line, buffer, nextPieceAt(ctx.currentTime, line.playedUntil));
        }
        if (piece.last) {
          line.complete = true;
          if (line.sources.size === 0) end(line);
        }
      } catch (error) {
        failed(line, error);
      }
    },

    stop,
  };
}
