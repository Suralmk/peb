# src/providers/stt

"Ears" providers: speech-to-text, cloud or local. Each takes one spoken sentence as a WAV file and
returns its words (`types.ts`).

| File               | Provider                 | How                                             |
| ------------------ | ------------------------ | ----------------------------------------------- |
| `whisper-local.ts` | Whisper on this computer | whisper.cpp's server on 127.0.0.1, `/inference` |

Cloud ears (OpenAI, Deepgram) come later in phase 6; until then choosing them says so plainly and
sends nothing.
