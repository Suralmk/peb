# Phase 6: Voice (shortcut, ears, listening pill, done sound): design

Approved by the user on 2026-12-10.

## Intent

The user presses the shortcut, says a sentence, and Peb does it. The orb goes through listening,
working and done, the listening pill shows what is happening, and the done sound plays.

**Done when** (build plan, adjusted): pressing the shortcut and saying "open my downloads folder"
opens it, the orb moves through listening, working and done, and the done sound plays. The
"Hey Peb" wake word is the last step of phase 6 and waits for a trained openWakeWord model.

## Decisions already made (2026-12-10)

- **Shortcut first.** The shortcut in Settings (default `Ctrl + Alt + Space`) starts listening. The
  wake word comes later with openWakeWord and `onnxruntime-node` (asked for separately), once a
  "Hey Peb" model is trained.
- **Local ears: whisper.cpp's `whisper-server.exe`.** It is a prebuilt Windows binary from the
  official whisper.cpp release, kept in `models/whisper/bin/` (ignored by git) next to
  `ggml-base.en.bin`. No npm package.

## Design

1. **Trigger** (`src/main/voice-shortcut.ts`): turns the saved shortcut text into an Electron
   accelerator (`Ctrl + Alt + Space` becomes `Ctrl+Alt+Space`) and registers it with
   `globalShortcut`. It registers again when the setting changes. If Windows refuses it (taken by
   another app), the shortcut stays off and Settings says so in plain words. Pressing it while
   listening stops early, and pressing it while working does nothing.
2. **Microphone** (orb window, as in ADR 0004): `getUserMedia` (audio only) and an AudioWorklet
   that turns the audio into 16 kHz mono 16-bit samples. Main allows the `media` permission for
   the orb window only. The microphone is open only while listening, never while idle.
3. **End of speech** (`src/shared/speech-end.ts`, pure and tested): a simple loudness detector over
   30 ms frames. It learns the room noise in the first 300 ms. Speech has started when a frame
   goes clearly above that, and the sentence ends after 800 ms of quiet. The limits are 10 s in
   total, and 5 s with no speech at all ("I didn't hear anything."). A model-based detector (for
   example Silero) can replace it later with the wake word.
4. **Audio to main**: one IPC message with the samples (at most 10 s, about 320 KB). Main checks
   the type and size, then wraps the samples in a WAV file in memory (`src/main/wav.ts`, tested).
   No audio touches disk.
5. **Ears providers** (`src/providers/stt/`), shaped like the brain's:
   `SttProvider = ({ wav, key, fetch, signal }) => { kind: "text", text } | { kind: "error", error }`.
   - `whisper-local`: posts the WAV to the local server's `/inference` on 127.0.0.1. Nothing
     leaves the computer.
   - `openai` and `deepgram` (cloud, the user's key): in a later commit of this phase, after
     checking each provider's current docs for model names and endpoints.
6. **Whisper server** (`src/main/capabilities/whisper-server.ts`): starts `whisper-server.exe` as
   a fixed program with an argument array (model path, `--host 127.0.0.1`, a free port, English,
   thread count). There is no shell and no text from the model in the arguments. It starts
   lazily, on the first use of the shortcut, so it doesn't use about 200 MB of memory until
   needed. It is stopped when Peb quits. If the binary or model is missing, I say so plainly ("I
   need the Whisper files first. See models/README.md.").
7. **Flow** (`src/main/voice.ts`, tested with fakes): shortcut, then the orb listens and shows the
   pill, then the audio arrives. The orb shows working while the ears turn it into text and the
   pill shows the words. Then `assistant.ask(text)` runs, the same path as typed requests (brain,
   then phrase matcher, then engine). Done shows the check and plays the sound. On failure the orb
   goes idle and the pill shows the plain message for about 3 s.
8. **Listening pill** (orb window): matches `desktop-listening.webp`. It sits about 12 px above the
   orb, measures about 360 x 58, and is Night `#0B1126` at 92 percent with a 1 px pale blue
   border. An Ice waveform on the left follows the real mic level, and Cabin 15 px white text is
   on the right. It fades over 300 to 400 ms. The text says "Listening…", then the recognised
   words, then a failure message if there is one. Whisper isn't streaming, so the words appear
   once the sentence ends, not word by word. The orb window grows taller to fit the pill, and
   clicks still pass through everywhere except the orb.
9. **Done sound**: made in the orb window with Web Audio instead of audio files, so there are no
   licences to track. "Chime" is two soft sine notes and "Pop" is one short blip. "Silent" plays
   nothing. It plays on every done, typed or spoken.

## Left open, said plainly

- The "Hey Peb" wake word (needs a trained model and `onnxruntime-node`).
- Cloud ears (OpenAI, Deepgram) until their docs are checked.
- While the main window is open the desktop orb is hidden, so speaking then shows no orb. Home
  still lists the result.
- Packaged builds: where the Whisper files live for installed users (phase 9).
