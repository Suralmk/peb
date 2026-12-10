import { fetchAudio } from "./http";
import type { TtsProvider } from "./types";

export const DEEPGRAM_VOICE = "aura-2-thalia-en";
export const DEEPGRAM_SPEAK_URL = "https://api.deepgram.com/v1/speak";

// Deepgram Aura-2 with the user's key (in a header, never in the URL). Only the line Peb says is
// sent. MP3: about a seventh the size of WAV, so it arrives sooner on a slow connection.
export const deepgramVoice: TtsProvider = ({ text, key, fetch, signal }) => {
  const query = new URLSearchParams({
    model: DEEPGRAM_VOICE,
    encoding: "mp3",
  });
  return fetchAudio(
    fetch,
    `${DEEPGRAM_SPEAK_URL}?${query.toString()}`,
    {
      method: "POST",
      headers: { authorization: `Token ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ text }),
    },
    signal,
    "Deepgram",
  );
};
