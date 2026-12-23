import type { VoiceView } from "../shared/voice";

// The line Home adds under the conversation while Peb listens or works on spoken words, or to say
// why it heard nothing. Undefined when there is nothing to add.
export type VoiceLine = { you?: string; peb: string; tone: "working" | "note" };

export function voiceLine(view: VoiceView, lastAnswer: string | undefined): VoiceLine | undefined {
  const { state, pill } = view;
  const you = pill?.mode === "words" ? { you: pill.text } : {};
  if (state === "listening") return { ...you, peb: "Listening…", tone: "working" };
  if (state === "busy") return { ...you, peb: "Working on it…", tone: "working" };
  // An answer is already in the conversation; only what isn't there is shown here.
  if (pill?.mode === "message" && pill.text !== lastAnswer) return { peb: pill.text, tone: "note" };
  return undefined;
}
