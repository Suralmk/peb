import type { SttReply } from "./types";

// Live ears for one sentence: it goes up in pieces while it is said.
export type LiveSession = {
  push: (samples: Int16Array) => void;
  // The words, or an error (see ears.ts for what happens then).
  finish: () => Promise<SttReply>;
  cancel: () => void;
};

// The words so far, each time they change. They may still be corrected.
export type OnWords = (words: string) => void;

export const toBytes = (samples: Int16Array): Uint8Array =>
  new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength).slice();
