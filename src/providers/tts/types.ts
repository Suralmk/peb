// The voice's contract: given one short line of text, return it spoken, as a complete audio file
// (WAV or MP3) that the orb window can decode and play. Audio stays in memory.

export type TtsError = "auth" | "busy" | "credit" | "unreachable" | "slow" | "failed";

export type TtsReply = { kind: "audio"; audio: Uint8Array } | { kind: "error"; error: TtsError };

export type TtsInput = {
  text: string;
  key: string;
  fetch: typeof fetch;
  signal: AbortSignal;
};

export type TtsProvider = (input: TtsInput) => Promise<TtsReply>;
