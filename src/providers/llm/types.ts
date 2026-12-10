// The brain's contract: given the user's sentence and the enabled skills as tools, either say which
// ONE tool to call and with what arguments, or answer in words. Everything here is untrusted: the
// skill engine checks calls, and replies are cleaned before they are shown or spoken.

export type ToolSpec = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};

export type BrainError = "auth" | "busy" | "missing-model" | "unreachable" | "slow" | "failed";

export type BrainReply =
  | { kind: "call"; name: string; args: unknown }
  // The model answered in words (possibly none, or declined): no skill fits.
  | { kind: "text"; text: string }
  // More than one call: Peb does one thing per request.
  | { kind: "many" }
  | { kind: "error"; error: BrainError };

// Earlier turns of this conversation, oldest first, so a follow-up makes sense.
export type ChatTurn = { role: "user" | "assistant"; text: string };

export type ProviderInput = {
  text: string;
  history?: readonly ChatTurn[];
  tools: readonly ToolSpec[];
  key: string;
  fetch: typeof fetch;
  signal: AbortSignal;
};

export type LlmProvider = (input: ProviderInput) => Promise<BrainReply>;

export const INSTRUCTIONS =
  "You are Peb, a friendly desktop assistant on Windows. If one of the tools does what the user " +
  "asked, call that one tool and fill in its arguments from their words. Call at most one tool. " +
  "Otherwise answer in one or two short, plain sentences, without markdown, lists or emoji: your " +
  "answer is shown and read aloud. If you can't do something, say so plainly.";
