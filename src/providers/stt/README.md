# src/providers/stt

"Ears" providers: speech-to-text, cloud or local. Each takes one spoken sentence as a WAV file and
returns its words (`types.ts`).

| File               | Provider                       | How                                             |
| ------------------ | ------------------------------ | ----------------------------------------------- |
| `whisper-local.ts` | Whisper on this computer       | whisper.cpp's server on 127.0.0.1, `/inference` |
| `deepgram.ts`      | Deepgram (cloud, user's key)   | `/v1/listen`, model `nova-3`, key in a header   |
| `deepgram-live.ts` | Deepgram live (same key)       | WebSocket while you speak; key as a subprotocol |
| `hasab.ts`         | Hasab live (cloud, user's key) | one HTTPS request, then a one-time WebSocket    |

OpenAI ears come later; until then choosing them says so plainly and sends nothing.
