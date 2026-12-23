# 0011: Streamed speech, Hasab, and a pill that wraps (v0.3.2)

- **Status:** Accepted
- **Date:** 2026-12-23
- **Extends:** ADR 0008 (spoken answers, live ears) and ADR 0009 (the listening pill).

## Context

Deepgram's ears already streamed the voice up, but nothing showed until the sentence ended. Peb's
voice was fetched as a whole file before it played. The pill kept one line and the last 64
characters, so long answers were cut off. The user also wants Hasab, for Amharic, Afaan Oromo and
Tigrinya as well as English.

## Decision

1. **Live words.** The pill shows the words while they are said, with Deepgram
   (`interim_results`) and Hasab. Guesses are only shown: the request uses the final words.
2. **Streamed voice.** Deepgram and Hasab send raw 16-bit samples, which go to the orb window in
   pieces and play back to back (`src/providers/tts/pcm.ts`, `src/orb/speech.ts`). ElevenLabs,
   MiniMax and Piper still send a whole file. The brain's answer itself is not streamed.
3. **Hasab** for ears and voice, with one key, a language and a speaker. One HTTPS request carries
   the key and returns a one-time WebSocket address; Peb opens it only on `wss://api.hasab.ai`.
   - If the live stream fails, the sentence goes through a new stream, not Hasab's upload API,
     which keeps an audio record. A wrong key, no credit or a rate limit is said at once instead.
   - The voice's language follows the letters of the line (Ge'ez or Latin), then the chosen
     language, because Peb's own lines are English and its chat answers may not be.
   - The brain answers in the chosen language while Hasab speaks (or hears, with the voice off),
     and in English otherwise. Skills' own result lines stay English.
4. **"Keep listening" turns off when Hasab ears are chosen**, because Hasab charges at least a
   minute per stream. The user can turn it back on.
5. **The pill wraps** onto new lines and grows upward, up to 640 px wide (399 px when the orb is at
   the left or right). This replaces "truncates at the start" in the screen rules.
6. **Peb waits longer for you.** A sentence ends after 1.5 s of quiet (was 0.8 s), and the room's
   noise is the quietest moment heard, not the first 0.3 s, so a soft voice that starts at once is
   no longer taken for noise. Every answer starts 0.7 s later in exchange.
7. **An answer stays in the pill until Peb has said it**, and at least long enough to read.
8. **The brain is told what it can't see** (the screen, pictures, pages, file contents), after it
   described a screenshot it was never sent.
9. **Web apps are their own apps.** Pinterest and others run in a browser's process; closing or
   switching to one no longer means the browser, nor the other way round (extends ADR 0010).
10. **Shiromeda Serif for Ge'ez letters** (Amharic, Tigrinya) in the app and the pill, chosen by the
    owner; extends ADR 0005. Latin text keeps Gidolinya and Cabin. It has one weight.
11. **The main window's glow moves**, chosen by the owner: three pools in Peb Blue, Sky and Cyan
    drift slowly and blend. It changes two brand rules there ("only the orb is animated", "any
    colour other than blue"). Still one glow, from the bottom, and still with reduced motion.
12. **A microphone button in Home's input**, the same as the shortcut. The desktop orb and its pill
    are hidden while the window is open, so Home shows the live words and problems itself.

## Consequences

- **Shiromeda Serif is not shipped.** The file says "Copyright 2019 Anbassa Design. All Rights
  Reserved" and no licence to share it is known, so Peb only uses it when it is installed in
  Windows, and otherwise shows Windows' own Ge'ez font. Bundle it once permission is confirmed.
- Hasab keeps live transcripts and spoken lines in the user's account; setup and Settings say so.
- A failed live stream that is sent again may be charged twice by Hasab.
- With Afaan Oromo chosen, Peb's English lines are read with the Afaan Oromo voice: both use Latin
  letters.
- Hasab's 11 speakers are listed in `src/shared/hasab.ts`; if Hasab changes them, update the list.
- The orb window is taller (560 px). It stays click-through everywhere but the orb.
