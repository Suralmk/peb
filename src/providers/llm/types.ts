// The brain's contract: given the user's sentence and the enabled skills as tools, say which ONE
// tool to call and with what arguments. Everything here is untrusted; the skill engine checks it.

export type ToolSpec = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};

export type BrainError = "auth" | "busy" | "missing-model" | "unreachable" | "slow" | "failed";

export type BrainReply =
  | { kind: "call"; name: string; args: unknown }
  // The model answered in words (or declined): no skill fits.
  | { kind: "text" }
  // More than one call: Peb does one thing per request.
  | { kind: "many" }
  | { kind: "error"; error: BrainError };

export type ProviderInput = {
  text: string;
  tools: readonly ToolSpec[];
  key: string;
  fetch: typeof fetch;
  signal: AbortSignal;
};

export type LlmProvider = (input: ProviderInput) => Promise<BrainReply>;

export const INSTRUCTIONS =
  "You are Peb, a desktop assistant on Windows. Pick the one tool that does what the user asked " +
  "and fill in its arguments from their words. Call at most one tool. If no tool fits, reply " +
  "with one short sentence and call nothing.";
