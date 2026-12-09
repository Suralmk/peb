# Architecture

Plain-words description of how Peb fits together. No code exists yet.

## The big picture

Peb is an Electron app written in TypeScript. It has one main process and two windows.

- **Main process** (`src/main/`): owns the windows, the tray icon, start with Windows, the skill
  engine, the model providers and memory. Everything that touches the operating system happens here.
- **Orb window** (`src/orb/`): a small transparent, frameless, always-on-top window at the bottom
  center of the screen, just above the taskbar. It shows Peb in one of four states (idle,
  listening, working, done) and a glass pill with the user's words while listening.
- **Main app window** (`src/app/`, React + Vite): opens only when asked for. First run shows a
  welcome screen and five setup steps (About you, Brain and ears, Skills, Look and feel,
  Permissions). After that it has four tabs: Home, Skills, Memory, Settings.
- **Preload** (`src/preload/`): the only bridge between the windows and the main process. One
  preload per window (`app.ts`, `orb.ts`), built as CommonJS because the renderers are sandboxed.
  Each exposes a small typed API as `window.peb` (types in `src/shared/bridge.ts`); main checks
  every value a window sends before acting on it.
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

## Models are pluggable

Three provider types sit behind small shared interfaces in `src/providers/`:

- **Brain** (`llm/`): picks a skill and its parameters.
- **Ears** (`stt/`): speech to text.
- **Voice** (`tts/`): text to speech, later. For now Peb plays a sound instead of speaking.

Each can be a cloud provider using the user's own API key, or a local model on the computer.

## Skills

A skill is one TypeScript file in `src/skills/` with a name, description, example phrases,
parameter schema, run function and result message. A registry lists all skills. Users switch
skills on and off; only enabled skills are offered to the brain. New skills arrive by pull request.

Skill groups, as shown in the brand screenshots: Open apps, Open folders and projects (including a
folder in VS Code), Links and web search, Find files, System controls, Timers and reminders, Media
and windows, Work modes (one phrase opens a saved set of apps).

## Memory

Stored locally in `src/memory/`:

- **Profile**: name, code editor and similar preferences from setup.
- **Named folders**: "portfolio" means a specific path.
- **Learned habits**: patterns Peb picks up over time.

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
