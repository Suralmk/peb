import type { BrainProvider, EarsProvider, VoiceProvider } from "../../shared/settings";
import { PROVIDER_NAMES } from "../options";

// One plain line saying what leaves the computer for the chosen providers (safety rule 5). Since
// v0.3.0 a cloud brain also gets what Memory holds about the user (src/memory/context.ts).
export function disclosure(
  brain: BrainProvider,
  ears: EarsProvider,
  voice: VoiceProvider = "off",
): string {
  const base = brainAndEars(brain, ears);
  const spoken =
    voice === "off" || voice === "piper-local"
      ? base
      : `${base} What I say back is sent to ${PROVIDER_NAMES[voice]} to make my voice.`;
  // Hasab saves live transcripts and the lines it speaks (developer.hasab.ai).
  return ears === "hasab" || voice === "hasab"
    ? `${spoken} Hasab keeps those words in your Hasab account.`
    : spoken;
}

function brainAndEars(brain: BrainProvider, ears: EarsProvider): string {
  const brainCloud = brain !== "ollama";
  const earsCloud = ears !== "whisper-local";
  const b = PROVIDER_NAMES[brain];
  const e = PROVIDER_NAMES[ears];
  if (!brainCloud && !earsCloud) return "Everything stays on this computer.";
  if (brainCloud && !earsCloud) {
    return `What you ask, with what I know about you, is sent to ${b} to understand it. Your voice stays on this computer.`;
  }
  if (!brainCloud) {
    return `Your voice is sent to ${e} to turn it into words. Everything else stays on this computer.`;
  }
  if (b === e) return `What you ask, what I know about you and your voice are sent to ${b}.`;
  return `What you ask, with what I know about you, is sent to ${b}, and your voice to ${e}.`;
}
