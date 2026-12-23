// Hasab's choices, shared by Settings and the providers.
export const HASAB_LANGUAGES = ["amh", "eng", "orm", "tir"] as const;
export type HasabLanguage = (typeof HASAB_LANGUAGES)[number];

// Every speaker works in every language (GET /v1/tts/speakers).
export const HASAB_SPEAKERS = [
  "Selam",
  "Aster",
  "Lemlem",
  "Hanna",
  "Yared",
  "Haile",
  "Tigist",
  "Daniel",
  "Almaz",
  "Dawit",
  "Tsega",
] as const;
export type HasabSpeaker = (typeof HASAB_SPEAKERS)[number];

const ETHIOPIC = /\p{Script=Ethiopic}/u;

// The language to say a line in. Peb's own lines are English while its chat answers follow the
// user, so the script decides: Ge'ez letters are Amharic or Tigrinya, Latin ones English or Afaan
// Oromo, and the chosen language settles which.
export function hasabVoiceLanguage(text: string, chosen: HasabLanguage): HasabLanguage {
  if (ETHIOPIC.test(text)) return chosen === "tir" ? "tir" : "amh";
  return chosen === "orm" ? "orm" : "eng";
}

const REPLY_LANGUAGES: Record<HasabLanguage, string> = {
  amh: "Amharic, in Ge'ez script",
  eng: "English",
  orm: "Afaan Oromo",
  tir: "Tigrinya, in Ge'ez script",
};

// The language the brain answers in: the chosen one while Hasab speaks (or hears, with the voice
// off), otherwise English. Another voice always gets English, because it can't speak the rest.
// Skill arguments stay as things are named on the computer, or skills wouldn't find them.
export function replyLanguageRule(ears: string, voice: string, chosen: HasabLanguage): string {
  const hasab = voice === "hasab" || (voice === "off" && ears === "hasab");
  const language = hasab ? chosen : "eng";
  const rule =
    `Always answer in ${REPLY_LANGUAGES[language]}, even when the user or the conversation so ` +
    "far uses another language.";
  return language === "eng"
    ? rule
    : `${rule} In tool arguments, write the names of apps, folders, files and sites the way they ` +
        "appear on the computer, usually in English (for example Chrome, Downloads).";
}
