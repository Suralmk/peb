# 0008: Spoken answers, chat replies and live ears (v0.2.0)

- **Status:** Accepted; the conversation part is superseded by [0009](0009-personal-conversation-awake-orb.md)
- **Date:** 2026-12-10

## Context

Up to v0.1.0, Peb only played a done sound, answered "I can't do that yet" to anything that
wasn't a skill, and sent the whole recorded sentence to the ears after it ended. Users found voice
requests slow (4 to 5 s) and the app not interactive enough.

## Decision

1. **Peb speaks.** Settings → Voice: Off (default), Deepgram Aura-2, ElevenLabs, MiniMax, or Piper
   on this computer. Peb says its result line, its replies and timer messages
   (`src/main/speaker.ts`). The orb window plays the audio after the done sound
   (`src/orb/speech.ts`); the check stays until the line ends, plus 2 s (4 s when silent).
   - Cloud voices use the user's own key (safeStorage). Only the line Peb says is sent; the
     Settings note says so when one is chosen (safety rule 5).
   - ElevenLabs: Peb uses the first premade voice in the user's library, because the docs promise
     no single voice id to every account. MiniMax: `speech-2.8-turbo`, `English_Graceful_Lady`.
   - Piper: `piper.exe` from rhasspy/piper's last Windows release (2023.11.14-2) and the en_US
     "john" voice, downloaded on first use like Whisper, pinned by SHA-256. GitHub publishes no
     digest for that zip; the pin is the hash of the official release file, taken on 2026-12-10.
     Piper runs as a fixed program with fixed arguments; the line goes in on standard input, never
     through a shell (safety rule 3). The zip includes espeak-ng (GPL-3.0); Peb doesn't ship it, it
     only downloads the official release when asked and runs it as a separate program. The john
     voice was trained on LibriVox (public domain); its model card names no other licence.
2. **Peb chats back.** When no skill fits, the brain may answer in one or two plain sentences.
   The answer is cleaned (`src/shared/reply.ts`: no markdown, at most 400 characters), shown on
   Home as a conversation and spoken. The last three exchanges go with each request so follow-ups
   make sense; the conversation lives in memory only and is gone when Peb quits.
3. **Live ears.** With Deepgram as ears, the sentence streams over Deepgram's live WebSocket
   while it is said (key as the `token` subprotocol, never in the URL), so the words are ready
   about 0.4 s after it ends. If the live connection fails or is slow, the recorded sentence is
   sent the ordinary way. When listening starts, Peb also opens the connections to the chosen
   brain and voice (an empty HEAD request), because a new secure connection costs this kind of PC
   0.5 to 1.4 s.

## Consequences

- No new npm dependencies: plain `fetch`, Node's built-in `WebSocket`, Web Audio.
- What leaves the computer grows by one item when a cloud voice is chosen: Peb's own answer text.
- Speaking makes the check last longer; listening again stops Peb mid-sentence.
- ElevenLabs and MiniMax are built from their API docs and unit-tested, but were not tried with a
  real key when this was written.
