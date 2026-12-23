// The ears' contract: given one spoken sentence as a WAV file, return its words.

export type SttError = "auth" | "credit" | "busy" | "unreachable" | "slow" | "failed";

export type SttReply = { kind: "text"; text: string } | { kind: "error"; error: SttError };

export type SttInput = {
  wav: Uint8Array;
  // The user's key for a cloud provider; empty for local ears.
  key: string;
  fetch: typeof fetch;
  signal: AbortSignal;
};

export type SttProvider = (input: SttInput) => Promise<SttReply>;
