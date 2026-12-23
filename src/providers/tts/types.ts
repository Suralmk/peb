// The voice's contract: given one short line of text, return it spoken, either as a complete audio
// file (WAV or MP3) or as a stream of raw 16-bit mono samples that can be played while the rest is
// still being made. Audio stays in memory.

export type TtsError = "auth" | "busy" | "credit" | "unreachable" | "slow" | "failed";

export type SpeechStream = {
  sampleRate: number;
  // Whole little-endian 16-bit samples. The first piece is already here.
  pieces: AsyncIterable<Uint8Array>;
};

export type TtsReply =
  | { kind: "audio"; audio: Uint8Array }
  | ({ kind: "stream" } & SpeechStream)
  | { kind: "error"; error: TtsError };

export type TtsInput = {
  text: string;
  key: string;
  fetch: typeof fetch;
  // Aborting also ends a stream that is still arriving.
  signal: AbortSignal;
};

export type TtsProvider = (input: TtsInput) => Promise<TtsReply>;
