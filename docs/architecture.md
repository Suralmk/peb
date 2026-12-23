# Architecture

Plain-words description of how Peb fits together.

## The big picture

Peb is an Electron app written in TypeScript. It has one main process and two windows.

- **Main process** (`src/main/`): owns the windows, the tray icon, start with Windows, the skill
  engine, the model providers and memory. Everything that touches the operating system happens here.
- **Orb window** (`src/orb/`): a small transparent, frameless, always-on-top window at the bottom
  center of the screen, just above the taskbar. It shows Peb in one of five states (idle,
  listening, working, speaking, done; ADR 0009) and a pill with the user's words while listening.
- **Main app window** (`src/app/`, React + Vite): opens by itself until setup is finished, then
  only when asked for (tray, orb click, launching Peb again). First run shows a welcome screen and
  five setup steps (About you, Brain and ears, Skills, Look and feel, Permissions); the current
  step is saved, so closing part way resumes there. After that it has four tabs: Home, Skills,
  Memory, Settings. No router: the saved setup state and one tab value decide what shows. While
  the window is on screen the desktop orb fades out, so there is only ever one Peb in view.
- **Preload** (`src/preload/`): the only bridge between the windows and the main process. One
  preload per window (`app.ts`, `orb.ts`), built as CommonJS because the renderers are sandboxed.
  Each exposes a small typed API as `window.peb` (types in `src/shared/bridge.ts`); main checks
  every value a window sends before acting on it.
- **Saved data** (main process only): `settings.json` (every choice from setup and Settings) and
  `memory.json` (profile, named folders, learned items) in Electron's userData folder. Types,
  defaults and validators live in `src/shared/settings.ts` and `src/shared/memory.ts`; every
  update from the window is validated whole and rejected if anything is wrong (never fixed up).
  Missing or corrupt files load the defaults; writes go to a temp file and are renamed over the
  old one. The window's bridge (`src/main/app-ipc.ts`) answers only the main window.
- **API keys:** `keys/<provider>.bin`, encrypted with Electron safeStorage. The window can set,
  clear or ask whether a key exists; it can never read one back. If the OS cannot encrypt, the key
  is refused rather than stored in plain text.
- **Orb visibility:** the desktop orb hides for any of three reasons (a full-screen app, the main
  window open, "When idle: Hide" while idle) and shows again when none apply
  (`src/main/orb-presence.ts`).
- **Full-screen apps:** main asks Windows every second (`SHQueryUserNotificationState` through
  koffi) whether a full-screen app, game or presentation is in front, and fades the orb out until
  it is not.

## How a request flows

1. The orb is idle and listening for the wake word "Hey Peb".
2. On the wake word (detected on the computer with openWakeWord), the orb switches to listening
   and the **ears** (speech-to-text provider) turn speech into text. Audio is captured in the orb
   window and goes straight to the provider: no media server (ADR 0004). The user can also type in the Home tab.
3. The text and the list of enabled skills go to the **brain** (LLM provider) using tool calling.
4. The brain answers with **one registered skill and its parameters**. Nothing else is accepted.
5. The skill engine **validates every parameter** against the skill's schema. Invalid answers are
   rejected with a plain message.
6. The orb switches to working, and the skill runs in the main process using fixed APIs.
7. The orb shows done, the **done sound** plays, and the skill's short result message is shown.
   On failure the orb returns to idle and the message explains what happened.

## How a spoken request runs today (phase 6)

Until the "Hey Peb" wake word is trained, the shortcut in Settings (default `Ctrl + Alt + Space`)
starts listening.

1. Main registers the shortcut with `globalShortcut` (`src/main/voice-shortcut.ts`). A shortcut
   Windows won't give is refused in Settings and the old one stays.
2. On the shortcut, `src/main/voice.ts` sets the orb to listening, shows the pill ("Listening…")
   and tells the orb window to open the microphone. Only the orb window may use the microphone,
   audio only (`src/main/media-permission.ts`), and only while listening.
3. The orb window records 16 kHz mono through an AudioWorklet (`src/orb/microphone.ts`). A simple
   loudness detector (`src/shared/speech-end.ts`) ends the sentence after 1.5 s of quiet (10 s at
   most, 5 s with no speech). Pressing the shortcut again stops early.
4. With Deepgram or Hasab as ears, the samples also go to main in 100 ms pieces while you speak, and on to
   their live WebSocket (`src/providers/stt/deepgram-live.ts`, `hasab.ts`); the pill shows the
   words as they come, and the final ones are used when they arrive in time. Listening also warms up the brain and voice connections (`src/main/prewarm.ts`).
   The samples go to main in one message, checked for type and size (`src/main/speech-audio.ts`),
   and are wrapped in a WAV in memory. No audio touches disk.
5. The ears (`src/main/ears.ts`) turn it into words: Deepgram or Hasab (cloud, the user's key) or local
   Whisper. Local Whisper is whisper.cpp's
   `whisper-server.exe` (`models/whisper/bin/`), started on first use as a fixed program with an
   argument array, listening on 127.0.0.1 only, and stopped when Peb quits
   (`src/main/capabilities/whisper-server.ts`).
6. The pill shows the words, and they go to the assistant exactly like a typed request.
7. Done plays the done sound, made in the orb window with Web Audio (`src/orb/done-sound.ts`). On
   failure the orb goes idle and the pill shows the plain message for 3 s.
8. With a voice chosen, `src/main/speaker.ts` turns the answer into audio (`src/main/voice-out.ts`)
   and the orb window plays it (`src/orb/speech.ts`). Deepgram and Hasab voices stream: the first
   samples play while the rest is still being made (ADR 0011). The check stays until it ends, plus 2 s.
   When no skill fits, the brain's short reply is the answer; Home shows the conversation
   (`src/main/conversation.ts`, memory only). See ADR 0008.

## Models are pluggable

Three provider types sit behind small shared interfaces in `src/providers/`:

- **Brain** (`llm/`): picks a skill and its parameters.
- **Ears** (`stt/`): speech to text.
- **Voice** (`tts/`): text to speech: Deepgram, ElevenLabs, MiniMax, Hasab, or local Piper.

Each can be a cloud provider using the user's own API key, or a local model on the computer.

## Skills

A skill is one TypeScript file in `src/skills/` with a name, description, example phrases,
parameter schema, run function and result message. A registry lists all skills. Users switch
skills on and off; only enabled skills are offered to the brain. New skills arrive by pull request.

Skills today (phase 8): open-app, open-folder, open-folder-in-editor, open-link, web-search,
find-file (Peb's own bounded walker over the user folders, `src/main/capabilities/file-finder.ts`),
set-volume, change-volume, lock-computer, media-control and window-control (fixed virtual keys and
user32 calls through koffi, `src/main/os/input.ts`), set-timer and cancel-timers (`src/main/timers.ts`,
saved to `timers.json`, a Windows notification, the done sound and the pill when one ends), and
start-work-mode (work modes saved in Memory). v0.3.1 (ADR 0010): close-app and switch-to-app
(the open windows through user32, `src/main/os/open-windows.ts`, closed with `WM_CLOSE` like the ✕
button, never force-quit), date-time, battery-status, open-settings (fixed `ms-settings:` pages),
screenshot (Pictures\Screenshots) and brightness (built-in screens, WMI).

Skill groups, as shown in the brand screenshots: Open apps, Open folders and projects (including a
folder in VS Code), Links and web search, Find files, System controls, Timers and reminders, Media
and windows, Work modes (one phrase opens a saved set of apps).

How a request runs today (phase 4):

1. Home sends the typed text to the main process (`ask`).
2. The brain (`src/main/brain.ts`) sends the sentence and the enabled skills (as tools) to the
   chosen provider (`src/providers/llm/`) and maps its one tool call back to `{ skill, params }`.
   Nothing else about the user is sent, and results are never sent back. When no key is saved, or
   the provider can't be reached or fails, the phrase matcher (`src/skills/matcher.ts`) handles a
   few fixed patterns ("open X", "open X in VS Code", "search YouTube for X") instead
   (`src/main/assistant.ts`).
3. The engine (`src/skills/engine.ts`) checks the skill is registered and its group is switched on,
   validates the parameters against the skill's schema (unknown keys are refused), and runs it.
4. Skills act only through capabilities (`src/main/capabilities/`): fixed programs started with
   argument arrays (`explorer.exe shell:AppsFolder\<AppID>`, `Code.exe <folder>`), Electron's
   `shell.openPath` and `shell.openExternal`. No shell, no command strings.
5. The skill runner sets the orb to working, then done or idle, and logs successes to
   `activity.json` for Home's Recent list.

## Memory

Stored locally in `src/memory/`:

- **Profile**: name, code editor and similar preferences from setup.
- **Named folders**: "portfolio" means a specific path.
- **Learned shortcuts** (`src/memory/learning.ts`): a sentence that led the brain to the same
  successful request twice runs that request directly from then on, without the brain (and
  without sending the sentence to a cloud brain). Only while "Keep learning" is on.

The Memory tab lets the user see, edit or forget all of it. API keys are encrypted with Electron
safeStorage and never stored or logged in plain text.

## Safety

- The model only chooses from registered skills. It never produces or runs arbitrary commands.
- Every parameter is validated before a skill runs.
- User data stays on the computer unless a provider call needs it, and the user is told plainly
  what leaves the computer.
- Renderers run with context isolation on and node integration off.

## Design

All UI follows `docs/brand/Peb-Brand-Essentials.html`. Design tokens live in `src/app/styles/`.
