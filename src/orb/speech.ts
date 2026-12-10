// Plays Peb's spoken answers in the orb window. One line at a time: a new line or stop() ends the
// one playing. Starts a moment later than asked, so the done sound is heard first.
const AFTER_DONE_SOUND_S = 0.35;

export function createSpeechPlayer(onEnded: (id: number) => void) {
  let context: AudioContext | undefined;
  let playing: { id: number; source: AudioBufferSourceNode } | undefined;

  const stop = (): void => {
    const was = playing;
    playing = undefined;
    if (was === undefined) return;
    was.source.onended = null;
    try {
      was.source.stop();
    } catch {
      // Not started yet: nothing to stop.
    }
    onEnded(was.id);
  };

  return {
    play: async (id: number, audio: ArrayBuffer): Promise<void> => {
      stop();
      context ??= new AudioContext();
      const ctx = context;
      try {
        await ctx.resume();
        const buffer = await ctx.decodeAudioData(audio);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.onended = () => {
          if (playing?.source !== source) return;
          playing = undefined;
          onEnded(id);
        };
        playing = { id, source };
        source.start(ctx.currentTime + AFTER_DONE_SOUND_S);
      } catch (error) {
        console.error("Peb could not play its voice", error);
        onEnded(id);
      }
    },
    stop,
  };
}
