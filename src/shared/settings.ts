import { HASAB_LANGUAGES, HASAB_SPEAKERS, type HasabLanguage, type HasabSpeaker } from "./hasab";
import { fail, ok, type Result } from "./result";
import { SKILL_GROUP_IDS, type SkillGroupId } from "./skills-catalog";
import { bool, intRange, isRecord, oneOf, shape, text, type Check } from "./validate";

export const BRAIN_PROVIDERS = ["openai", "anthropic", "gemini", "ollama"] as const;
export const EARS_PROVIDERS = ["whisper-local", "openai", "deepgram", "hasab"] as const;
// Spoken answers (v0.2.0): off, a cloud voice with the user's key, or Piper on this computer.
export const VOICE_PROVIDERS = [
  "off",
  "deepgram",
  "elevenlabs",
  "minimax",
  "hasab",
  "piper-local",
] as const;
export const SENSITIVITIES = ["strict", "balanced", "relaxed"] as const;
export const DONE_SOUNDS = ["chime", "pop", "silent"] as const;
export const ORB_POSITIONS = ["left", "center", "right"] as const;
export const ORB_SIZES = ["small", "medium", "large"] as const;
export const ORB_GLOWS = ["soft", "normal", "bright"] as const;
export const ORB_IDLES = ["visible", "fade", "hide"] as const;

// Cloud providers that need the user's own API key.
export const KEY_PROVIDERS = [
  "openai",
  "anthropic",
  "gemini",
  "deepgram",
  "elevenlabs",
  "minimax",
  "hasab",
] as const;
export type KeyProvider = (typeof KEY_PROVIDERS)[number];
export const isKeyProvider = (value: unknown): value is KeyProvider =>
  typeof value === "string" && (KEY_PROVIDERS as readonly string[]).includes(value);

export type BrainProvider = (typeof BRAIN_PROVIDERS)[number];

// How each brain is named to the user (setup, Settings and messages).
export const BRAIN_PROVIDER_NAMES: Record<BrainProvider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Google Gemini",
  ollama: "Ollama",
};
export type EarsProvider = (typeof EARS_PROVIDERS)[number];
export type VoiceProvider = (typeof VOICE_PROVIDERS)[number];
export type OrbPosition = (typeof ORB_POSITIONS)[number];
export type OrbSize = (typeof ORB_SIZES)[number];
export type OrbGlow = (typeof ORB_GLOWS)[number];
export type OrbIdle = (typeof ORB_IDLES)[number];

// 0 welcome, 1 about you, 2 brain and ears, 3 skills, 4 look and feel, 5 permissions, 6 done.
export type SetupStep = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const LAST_SETUP_STEP = 6;

export type OrbLook = { position: OrbPosition; size: OrbSize; glow: OrbGlow; idle: OrbIdle };

export type Settings = {
  brain: BrainProvider;
  ears: EarsProvider;
  voice: VoiceProvider;
  // The language Hasab hears and speaks, and who speaks (v0.3.2).
  hasab: { language: HasabLanguage; speaker: HasabSpeaker };
  wakeWord: string;
  sensitivity: (typeof SENSITIVITIES)[number];
  doneSound: (typeof DONE_SOUNDS)[number];
  skills: Record<SkillGroupId, boolean>;
  orb: OrbLook;
  startWithWindows: boolean;
  notifications: boolean;
  learn: boolean;
  // After answering a spoken request, listen again for a follow-up (v0.3.0).
  followUp: boolean;
  shortcut: string;
  setup: { completed: boolean; step: SetupStep };
};

export const DEFAULT_SETTINGS: Settings = {
  brain: "openai",
  ears: "whisper-local",
  voice: "off",
  hasab: { language: "eng", speaker: "Selam" },
  wakeWord: "Hey Peb",
  sensitivity: "balanced",
  doneSound: "chime",
  skills: Object.fromEntries(SKILL_GROUP_IDS.map((id) => [id, true])) as Record<
    SkillGroupId,
    boolean
  >,
  orb: { position: "center", size: "medium", glow: "normal", idle: "visible" },
  startWithWindows: true,
  notifications: true,
  learn: true,
  followUp: true,
  shortcut: "Ctrl + Alt + Space",
  setup: { completed: false, step: 0 },
};

const checkSettings: Check = shape({
  brain: oneOf(BRAIN_PROVIDERS),
  ears: oneOf(EARS_PROVIDERS),
  voice: oneOf(VOICE_PROVIDERS),
  hasab: shape({ language: oneOf(HASAB_LANGUAGES), speaker: oneOf(HASAB_SPEAKERS) }),
  wakeWord: text(1, 40),
  sensitivity: oneOf(SENSITIVITIES),
  doneSound: oneOf(DONE_SOUNDS),
  skills: shape(Object.fromEntries(SKILL_GROUP_IDS.map((id) => [id, bool]))),
  orb: shape({
    position: oneOf(ORB_POSITIONS),
    size: oneOf(ORB_SIZES),
    glow: oneOf(ORB_GLOWS),
    idle: oneOf(ORB_IDLES),
  }),
  startWithWindows: bool,
  notifications: bool,
  learn: bool,
  followUp: bool,
  shortcut: text(1, 40),
  setup: shape({ completed: bool, step: intRange(0, LAST_SETUP_STEP) }),
});

const checkOrbLook: Check = shape({
  position: oneOf(ORB_POSITIONS),
  size: oneOf(ORB_SIZES),
  glow: oneOf(ORB_GLOWS),
  idle: oneOf(ORB_IDLES),
});

export function isOrbLook(value: unknown): value is OrbLook {
  return checkOrbLook(value, "orb") === undefined;
}

export function validateSettings(value: unknown): Result<Settings> {
  const error = checkSettings(value, "settings");
  return error === undefined ? ok(value as Settings) : fail(error);
}

const NESTED = ["skills", "orb", "setup", "hasab"] as const;

// Merges a partial update (one level deep for skills, orb, setup and hasab), then validates the whole.
export function applySettingsPatch(current: Settings, patch: unknown): Result<Settings> {
  if (!isRecord(patch)) return fail("settings update must be an object");
  const next: Record<string, unknown> = { ...current, ...patch };
  for (const key of NESTED) {
    const part = patch[key];
    if (part !== undefined) {
      if (!isRecord(part)) return fail(`settings.${key} must be an object`);
      next[key] = { ...current[key], ...part };
    }
  }
  return validateSettings(next);
}

// Choosing ears. Hasab charges at least a minute for every time Peb listens, so choosing it turns
// "Keep listening" off; the user can turn it back on.
export const earsPatch = (current: EarsProvider, ears: EarsProvider): Partial<Settings> =>
  ears === "hasab" && current !== "hasab" ? { ears, followUp: false } : { ears };
