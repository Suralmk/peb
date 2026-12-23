import type { Choice } from "./choice";
import { HASAB_SPEAKERS, type HasabLanguage, type HasabSpeaker } from "../shared/hasab";
import type { Editor } from "../shared/memory";
import { BRAIN_PROVIDER_NAMES } from "../shared/settings";
import type {
  BrainProvider,
  EarsProvider,
  KeyProvider,
  VoiceProvider,
  OrbGlow,
  OrbIdle,
  OrbPosition,
  OrbSize,
  Settings,
} from "../shared/settings";

// Option wording shared by setup and Settings (Settings mirrors setup).
export const PROVIDER_NAMES: Record<BrainProvider | EarsProvider | KeyProvider, string> = {
  ...BRAIN_PROVIDER_NAMES,
  "whisper-local": "Whisper",
  deepgram: "Deepgram",
  elevenlabs: "ElevenLabs",
  minimax: "MiniMax",
  hasab: "Hasab",
};

export const BRAIN_OPTIONS: Choice<BrainProvider>[] = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "gemini", label: "Google Gemini" },
  { value: "ollama", label: "Ollama (on this computer)" },
];

export const EARS_OPTIONS: Choice<EarsProvider>[] = [
  { value: "whisper-local", label: "Whisper (on this computer)" },
  { value: "openai", label: "OpenAI" },
  { value: "deepgram", label: "Deepgram" },
  { value: "hasab", label: "Hasab" },
];

export const DONE_SOUND_OPTIONS: Choice<Settings["doneSound"]>[] = [
  { value: "chime", label: "Chime" },
  { value: "pop", label: "Pop" },
  { value: "silent", label: "Silent" },
];

export const SENSITIVITY_OPTIONS: Choice<Settings["sensitivity"]>[] = [
  { value: "strict", label: "Strict" },
  { value: "balanced", label: "Balanced" },
  { value: "relaxed", label: "Relaxed" },
];

export const POSITION_OPTIONS: Choice<OrbPosition>[] = [
  { value: "left", label: "Bottom left" },
  { value: "center", label: "Bottom center" },
  { value: "right", label: "Bottom right" },
];

export const SIZE_OPTIONS: Choice<OrbSize>[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

export const GLOW_OPTIONS: Choice<OrbGlow>[] = [
  { value: "soft", label: "Soft" },
  { value: "normal", label: "Normal" },
  { value: "bright", label: "Bright" },
];

export const IDLE_OPTIONS: Choice<OrbIdle>[] = [
  { value: "visible", label: "Stay visible" },
  { value: "fade", label: "Fade" },
  { value: "hide", label: "Hide" },
];

export const EDITOR_OPTIONS: Choice<Editor>[] = [
  { value: "vscode", label: "VS Code" },
  { value: "cursor", label: "Cursor" },
  { value: "jetbrains", label: "JetBrains" },
  { value: "none", label: "None" },
];

export const VOICE_OPTIONS: Choice<VoiceProvider>[] = [
  { value: "off", label: "Off" },
  { value: "deepgram", label: "Deepgram" },
  { value: "elevenlabs", label: "ElevenLabs" },
  { value: "minimax", label: "MiniMax" },
  { value: "hasab", label: "Hasab" },
  { value: "piper-local", label: "Piper (on this computer)" },
];

export const HASAB_LANGUAGE_OPTIONS: Choice<HasabLanguage>[] = [
  { value: "amh", label: "Amharic" },
  { value: "eng", label: "English" },
  { value: "orm", label: "Afaan Oromo" },
  { value: "tir", label: "Tigrinya" },
];

export const HASAB_SPEAKER_OPTIONS: Choice<HasabSpeaker>[] = HASAB_SPEAKERS.map((name) => ({
  value: name,
  label: name,
}));
