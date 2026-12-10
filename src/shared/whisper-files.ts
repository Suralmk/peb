// Whether the local Whisper files are on this computer, and how a download is going (ADR 0007).
export type WhisperFiles =
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "downloading"; percent: number }
  | { kind: "failed"; message: string };
