// The ears' contract: given one spoken sentence as a WAV file, return its words.

export type SttError = "auth" | "busy" | "unreachable" | "slow" | "failed";

export type SttReply = { kind: "text"; text: string } | { kind: "error"; error: SttError };

export type SttInput = {
  wav: Uint8Array;
  fetch: typeof fetch;
  signal: AbortSignal;
};

export type SttProvider = (input: SttInput) => Promise<SttReply>;
