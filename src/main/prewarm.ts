import type { BrainProvider, VoiceProvider } from "../shared/settings";

// Setting up a secure connection costs this kind of PC 0.5 to 1.4 s. When listening starts, Peb
// opens the connections it is about to need, so that happens while the user is still talking.
// A plain HEAD request with nothing in it: no key, no words.
const BRAIN_HOSTS: Partial<Record<BrainProvider, string>> = {
  openai: "https://api.openai.com/",
  anthropic: "https://api.anthropic.com/",
  gemini: "https://generativelanguage.googleapis.com/",
};
const VOICE_HOSTS: Partial<Record<VoiceProvider, string>> = {
  deepgram: "https://api.deepgram.com/",
  elevenlabs: "https://api.elevenlabs.io/",
  minimax: "https://api.minimax.io/",
  hasab: "https://api.hasab.ai/",
};

export function prewarmUrls(brain: BrainProvider, voice: VoiceProvider): string[] {
  return [BRAIN_HOSTS[brain], VOICE_HOSTS[voice]].filter((u): u is string => u !== undefined);
}

export function prewarm(f: typeof fetch, urls: readonly string[]): void {
  for (const url of urls) {
    f(url, { method: "HEAD", signal: AbortSignal.timeout(5000) }).then(
      () => undefined,
      () => undefined,
    );
  }
}
