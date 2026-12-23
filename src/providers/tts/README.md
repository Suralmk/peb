# src/providers/tts

"Voice" providers: text-to-speech. Each takes one short line and returns it spoken, as a whole
WAV or MP3 file or as a stream of raw samples, in memory (`types.ts`, `pcm.ts`). Chosen in Settings → Voice (ADR 0008).

| File             | Provider                     | How                                                        |
| ---------------- | ---------------------------- | ---------------------------------------------------------- |
| `deepgram.ts`    | Deepgram Aura-2 (user's key) | `/v1/speak`, `aura-2-thalia-en`, streamed, key in a header |
| `elevenlabs.ts`  | ElevenLabs (user's key)      | first premade voice, `eleven_flash_v2_5`, MP3              |
| `minimax.ts`     | MiniMax (user's key)         | `/v1/t2a_v2`, `speech-2.8-turbo`, hex MP3 in JSON          |
| `hasab.ts`       | Hasab (user's key)           | `/v1/tts/stream`, then a one-time WebSocket, streamed      |
| `piper-local.ts` | Piper on this computer       | `piper.exe`, fixed arguments, line on standard input       |
