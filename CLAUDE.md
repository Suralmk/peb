# CLAUDE.md

Standing instructions for every session on Peb. Read this file first.

## 1. Project summary

- Peb is an open-source, voice-first desktop AI assistant, for Windows first (macOS and Linux later).
- It lives as a small glowing orb at the bottom center of the screen, just above the taskbar.
- Say "Hey Peb" and it opens apps, folders, a folder in VS Code, links and web searches, finds files, controls system and media, and sets timers.
- It plays a done sound when a task finishes and, with a voice chosen, says what it did. When no
  skill fits, it answers in a short sentence (Home shows the conversation).
- Stack: Electron + TypeScript, React + Vite for the app window, pnpm as the package manager. Models (brain, ears, later voice) are pluggable: cloud with the user's own key, or local.

## 2. Always read first

Before any UI, copy, icon or styling work, read `docs/brand/Peb-Brand-Essentials.html` and follow it. If a request conflicts with the brand essentials, say so before doing it.

Also read `docs/architecture.md` before structural changes, and `docs/decisions/` before reversing an earlier decision. Before any work on skills, the skill engine, providers or OS access, read `docs/agent-design.md`.

## 3. Architecture map

| Folder | What belongs there |
|---|---|
| `docs/brand/` | Brand essentials (source of truth for look, sound, motion and voice) |
| `docs/brand/screens/` | Screenshots and orb states taken from the brand file, one image each |
| `docs/readme/` | README banners (`peb-banner-*.png`), designed to the brand essentials |
| `docs/architecture.md` | How the parts fit together |
| `docs/agent-design.md` | How words become actions: skill engine, capabilities, Windows approach per ability, safety layers |
| `docs/build-plan.md` | The 9 build phases and their "done when" lines |
| `docs/release.md` | How to build, sign and publish the Windows installer |
| `.github/` | CI and release workflows (GitHub Actions), Dependabot, pull request template |
| `docs/decisions/` | ADRs, one file per decision, numbered `NNNN-title.md` |
| `assets/icons/` | `Peb.ico` and PNG icons |
| `assets/sounds/` | Done sounds |
| `assets/fonts/` | Gidolinya and Cabin, with their licences (ADR 0005) |
| `src/main/` | Electron main process: windows, tray, startup, IPC, skill execution |
| `src/preload/` | Safe, typed bridge between main and renderers (`contextBridge`) |
| `src/orb/` | Orb window UI and its states (idle, listening, working, done) |
| `src/app/` | Main window (React + Vite) |
| `src/app/onboarding/` | Welcome + 5 setup steps |
| `src/app/screens/` | Home, Skills, Memory, Settings |
| `src/app/components/` | Shared glass components: card, input, pill, switch, button |
| `src/app/styles/` | Design tokens taken from the brand essentials |
| `src/skills/` | One file per skill + the registry |
| `src/providers/llm/` | Brain providers (tool calling) |
| `src/providers/stt/` | Ears providers (speech-to-text) |
| `src/providers/tts/` | Voice providers (later) |
| `src/memory/` | Local store and learning (profile, named folders, habits) |
| `src/shared/` | Types and constants used by more than one part |
| `tests/unit/`, `tests/integration/` | Tests |
| `web/` | The website, peb.sura.work: its own Vite + React package (`web/README.md`) |
| `scripts/` | Build and release helpers |

## 4. Working rules

- Read the relevant files before changing anything. Never guess an API, a library version or a file's contents: check it.
- Make a short plan for any change touching more than one file, and wait for approval when the change is large or hard to undo.
- Small, focused changes. One concern per commit. No drive-by refactors.
- TypeScript strict mode. No `any` without a comment explaining why.
- Every skill has a test. Every bug fix has a test that fails without the fix.
- Run type-check, lint and tests before saying a task is done, and report the real results. If something was not run or not verified, say so plainly.
- Use pnpm, always. Never npm or yarn: no `npm install`, no `package-lock.json`, no `yarn.lock`. Scripts run as `pnpm <script>`.
- Never install a dependency without asking first and saying why it is needed.
- Never commit secrets. API keys only ever go through safeStorage.
- Do not delete or overwrite files outside the task without asking.

## 5. Safety rules (never break these)

1. **Skills-only execution.** The LLM may only choose one registered skill and give its parameters. Nothing else runs.
2. **Parameter validation.** Every parameter is validated against the skill's schema before the skill runs. Invalid input is rejected, never "fixed up" silently.
3. **No arbitrary shell commands from model output.** Model text is never passed to a shell, `eval`, `exec` or a command string. Skills use fixed, specific APIs with validated arguments.
4. **User data stays local** unless a provider call needs it, and only the minimum needed is sent.
5. **The user is told what leaves the computer**, in plain words, before it happens for the first time (for example when choosing a cloud provider).
6. Renderers have no Node access. Context isolation on, node integration off. Skills run in the main process only.

## 6. UI rules (summary of the brand essentials)

- One centred column, 520 to 640 px wide. No sidebars, no side-by-side forms.
- Top bar: logo top left, status top right. During setup the status is the step dots. In the app the four tabs sit centred between them; nothing else goes in the top bar.
- The orb sits on top of every screen, then one headline and one line of help text, centred.
- One primary button per screen, solid Peb Blue `#2660F0`. Everything else is an outline or a text link.
- Inputs are pill-shaped glass (52 px, 46 px inside cards) with a label above. The placeholder is an example, never the label. Dropdown arrow 18 px from the right edge.
- Glass for surfaces (cards, inputs, pills, chips). Solid Peb Blue for actions. Solid Navy `#0A1130` for open dropdown lists and as the no-blur fallback. Never stack glass in glass more than once. No glass on light backgrounds.
- Three layers max: Night background with the glow, glass surface, solid blue action. No drop shadows on cards.
- One glow per screen, from the bottom only. In the main window it drifts slowly in the orb's blues and Cyan, blended (ADR 0011); elsewhere blue only. No long text over its brightest part.
- Type (ADR 0005): Gidolinya for headings, Cabin for body, interface and small uppercase labels, Shiromeda Serif for Ge'ez letters when it is installed (never shipped, ADR 0011), and the system mono stack (`"Cascadia Mono", Consolas, monospace`) for file paths. Sentence case headlines. Highlight at most one key word in blue.
- Gidolinya is Regular 400 only. Headings, card titles and the wordmark get a `0.022em` text stroke in `currentColor`; never bold, never synthesised bold. Size leads hierarchy: Display 96/92, H1 44/46, H2 36/42, H3 20/26 (ADR 0003).
- Logo and icons: when the mark renders at 24 px or smaller (app icon tiles 32 px and below), drop the ribbon and enlarge the face.
- Text contrast at least 4.5:1. On Night, use Sky or Ice for text, never Peb Blue text.
- Spacing on a 4 px grid (4, 8, 12, 16, 24, 28, 32, 48). Radii: pill for controls, 18 px cards, 14 px small cards.
- Motion: only the orb and the main window's glow move. State changes ease over 300 to 400 ms, no bouncing or flashing. Respect reduced motion.
- Voice: short, plain, first person ("I" for Peb, "you" for the user), honest. No error codes or model names up front.
- Mascot: never change its colour, eyes, ribbons or proportions; never more than one Peb on screen; no strong emotions.

## 7. Screens and the desktop orb (from the brand screenshots)

Reference images: `docs/brand/screens/` (the brand file's screenshots and orb states as separate
files). Open the matching image before building or changing a screen. Sizes below are measured from
the screenshots and are approximate; tokens and the brand file win when they are exact.

### The desktop orb (orb window)

- **Place:** horizontally centred on the screen of the primary display, sitting directly on top of
  the taskbar: the bottom of the ribbons nearly touches the taskbar's top edge (about 0 to 2 px gap).
  Use the display's work area, so it follows taskbar height, scaling and auto-hide. Position can be
  changed to left or right in Settings; centre is the default.
- **Size (Medium, at 1280 x 800):** the core sphere is about 56 px across, the whole orb with
  ribbons about 90 px. While listening it grows to about 1.3 times (core about 72 px). Small and
  Large scale the same artwork; they never change its shape.
- **Window:** transparent, frameless, always on top, no taskbar button, not focusable while idle,
  and click-through everywhere except the orb itself. It never steals focus from the user's app.
- **No background, no card, no shadow** around the orb on the desktop. Only the orb's own glow.
- **Listening pill:** a pill above the orb, horizontally centred on it, about 12 px gap. About 360 x 58 px.
  Dark Night fill at high opacity (about `#0B1126` at 90 percent or more) with a 1 px pale blue
  border, because the wallpaper behind it is unknown and the text must stay readable. Inside: the
  words in Cabin 400, about 15 px, white, centred; no waveform (ADR 0009). Grows in
  width with the text up to the column limit, then wraps onto new lines and grows upward, with
  29 px corners (ADR 0011). Shows the words live while they are said. Fades in and out over 300
  to 400 ms with the orb state.
- **States:** idle, listening, working, done, exactly as in `orb-*.webp`, plus `speaking` (ADR
  0009): eyes open while Peb says a reply or a refusal, ribbons moving with its voice. Done shows
  the check, the done sound plays, Peb says its line, then the orb returns to idle. Failure shows
  the plain message in the pill. After a spoken answer Peb listens again for a follow-up ("Keep
  listening" in Settings) until the user is quiet or says goodbye.
- **When idle setting:** Stay visible (default), Fade (dimmed), Hide (orb hidden until "Hey Peb").

### The orb artwork

- **Core:** a sphere, lit from the top. Top about `#2050D3`, centre about `#183FB8`, bottom about
  `#0B2580`, with a soft darker rim. Core diameter is about 73 percent of the orb's box; the ribbons
  and glow spread into a canvas 150 percent of the box (the brand file draws it at -25 percent offset).
- **Eyes:** two white vertical pills with a faint white glow. Listening: taller and brighter.
  Idle: closed, shown as two short horizontal dashes. Done: a white check replaces the eyes.
- **Ribbons:** three heavily blurred bands circling the core on a tilted ellipse: pale sky-white at
  the top left, Cyan `#22D3EE` on the right, Peb Blue to Sky along the bottom. They rotate at 9, 13
  and 17 seconds a turn, faster while working. While Peb speaks they swell and settle with its
  voice, one after another, like a wave (`src/orb/voice-wave.ts`).
- **Motion:** breathe 100 to 105 percent every 5 s, blink for 0.1 s about every 5 s. Reduced
  motion: no breathe, no drift, only the eyes change.
- Build it as layered, GPU-friendly CSS or canvas (core, eyes, three ribbon layers, glow), not as a
  video. It must look right on a transparent window over any wallpaper.

### Main window: shared skeleton

- Window about 1280 wide. Night background `#050816` with one glow rising from the bottom
  edge, fixed to the window (content scrolls over it). Keep long text out of the brightest part.
- Column 520 to 640 px, centred. Under the top bar: orb, headline (Gidolinya), one help line
  (Cabin, Ice/Haze), then the content, then the one primary button, then at most one text link
  (Back, Skip for now, Run setup again) centred under it.
- **Step dots (setup):** small 6 px dots, the current step is a longer Sky pill (about 20 x 6).
- **Tabs (app):** plain Ice text; the active tab sits in a filled dark pill (about `#152240`).
- **Status (app):** a small Sky dot with a soft glow, then `Listening for "Hey Peb"` in Cabin 13 px.
- **Orb size in the window:** large on Welcome, Setup done and Home (core about 120 to 160 px);
  medium on the About you step; small on other steps and the Skills, Memory and Settings tabs
  (core about 60 to 70 px).

### Main window: patterns

- **Settings group:** one glass card holding rows separated by 1 px hairlines. Each row: title
  (Cabin 600, white) and a short description under it (Cabin 400, about 12 px, Haze) on the left,
  and the control on the right in a fixed-width column (dropdown, input, choice pills or switch).
- **Section label** above a group: Cabin 500, about 13 px, Haze, sentence case, left aligned with
  the card (Memory and Settings).
- **Toggle list:** each item is its own small glass card (14 px radius) with title, example phrase in
  quotes as the description, and a switch on the right; 8 px between cards (Skills tab, Permissions).
- **Home:** greeting by time of day with the user's name, then a glass input ("Open my portfolio in
  VS Code") with a microphone icon button and a round Peb Blue send button inside its right end
  (spoken words show live in the conversation under it), then suggestion pills, then a
  "Recent" list: check icon, what was done, time on the right, hairline dividers, no card.
- **Memory:** rows of label, value, `Edit` text link and a remove `x`. File paths in the mono stack.
  A "Keep learning" switch card. "Forget everything" at the end.
- **Destructive action:** outline pill in Error `#E5484D` with Error-tinted text, never filled,
  never blue, and always confirmed in the app (never a native dialog).
- **Small inline action** (for example microphone "Allow", "Check for updates"): a selected-style
  pill or an outline pill, not a second solid blue button.
- **Welcome and Setup done:** no glass card. Orb, headline, help line, (suggestion pills on Done),
  a centred primary button narrower than the column (about 360 px), and a one-line note under it.
- **Settings mirrors setup:** every choice made in setup is editable in Settings with the same
  options and wording. Settings also adds Voice (Off, Deepgram, ElevenLabs, MiniMax, Hasab, Piper), wake word
  sensitivity, shortcut, About with version, and "Run setup again".

### Decided screen questions (ADR 0006)

1. **Logo top left:** the Horizontal lockup in Peb White (from "Four lockups, one family"), not
   the glowing orb.
2. **Setup step 3 (Skills):** one column, the same toggle list as the Skills tab.
3. **Desktop idle:** eyes closed as two short horizontal dashes, dim, as in `orb-idle.webp`. The
   desktop screenshot with open eyes is not followed.
4. **Settings vs setup:** Settings has Glow (Soft, Normal, Bright); both say "Bottom left",
   "Bottom center", "Bottom right".

## 8. Skill contract

Every skill is one TypeScript file in `src/skills/`, registered in the registry, and declares:

- **Name**: a unique, stable identifier in kebab-case (for example `open-folder`).
- **Description**: one plain sentence the LLM reads to decide when to use it.
- **Example phrases**: a few things a user might say, used for the LLM and shown in the Skills tab.
- **Parameter schema**: every parameter, its type, whether it is required and its limits. Used both to describe the tool to the LLM and to validate the LLM's answer.
- **Run function**: receives only validated parameters and the context it needs (for example memory lookups). Does one thing with fixed APIs. Never builds a shell command from text.
- **Result message**: a short, plain, first-person line for the user, for success and for failure (for example "I couldn't find that folder. Want to add it?").

A skill can be switched on or off by the user. A skill that is off is not offered to the LLM.

## 9. Naming and style conventions

- Files and folders: kebab-case (`open-folder.ts`, `glass-card.tsx`).
- React components: PascalCase (`GlassCard`).
- Functions and variables: camelCase.
- Named exports only. No default exports.
- Types and interfaces: PascalCase. Constants shared across files: UPPER_SNAKE_CASE in `src/shared/`.
- Asset files: `peb-[lockup]-[colour].[format]`, as in the brand essentials.

## 10. Definition of done

A task is done only when:

- It does what was asked, and nothing outside the task changed.
- Type-check, lint and tests were run, and the real results are reported.
- New skills and bug fixes have tests.
- UI work matches the brand essentials (use the ten-point check on page 32, and compare with the matching image in `docs/brand/screens/`).
- Safety rules in section 5 still hold.
- Docs (README, architecture, ADRs, this file) are updated if behaviour or structure changed.
- Anything not run, not verified or left open is stated plainly.

## 11. Current status

Phases 1 to 8 done, except the phase 6 wake word. Phase 2 (shell): the desktop orb in four
states above the taskbar (hidden while
a full-screen app is in front), tray, single instance, start with Windows (packaged builds only;
end-to-end check in phase 9). Phase 3 (screens): welcome, five setup steps and Done, then Home,
Skills, Memory and Settings. Choices are saved in `settings.json` and `memory.json` (userData),
API keys encrypted with safeStorage in `keys/`. Setup resumes where it stopped and never repeats.
The orb's look settings and Start with Windows take effect now; the desktop orb hides while the
main window is open. Phase 4 (skills): the skill engine (`src/skills/engine.ts`: registered,
enabled, parameters checked) and five skills: open-app (from `Get-StartApps`), open-folder (inside
home or a saved folder), open-folder-in-editor (VS Code, Cursor), open-link (http and https only)
and web-search (fixed sites). Typed requests on Home go through a phrase matcher
(`src/skills/matcher.ts`) until the brain arrives; the orb shows working, then done or idle, and
successes are listed under Recent (`activity.json`, last 50). Phase 5 (brain): typed requests go
to the chosen LLM (`src/providers/llm/`: OpenAI `gpt-6-luna`, Anthropic `claude-opus-5-5`, Gemini
`gemini-3.5-flash-lite`, Ollama `qwen3:4b`; plain `fetch`, no SDKs), which may pick one enabled skill;
`src/main/brain.ts` offers the tools, `src/main/assistant.ts` runs the choice through the engine
and falls back to the phrase matcher when no key is saved or the provider can't be reached. Only
the sentence and the enabled skills are sent. Phase 6 (voice, in progress): the shortcut
(`Ctrl + Alt + Space`) opens the microphone in the orb window, a loudness detector ends the
sentence, local Whisper (`whisper-server.exe` from `models/whisper/bin/`, started on first use,
127.0.0.1 only) turns it into words, and they go to the assistant like typed text; the listening
pill shows each step and the done sound (Web Audio) plays. Deepgram (`nova-3`, user's key) is the
cloud ears option. Still open in phase 6: the "Hey Peb" wake word (openWakeWord, needs a trained
model) and OpenAI ears. Phase 7 (memory): learned shortcuts (`src/memory/learning.ts`): a
sentence the brain got right twice runs directly from then on, while "Keep learning" is on.
Phase 8 (skills): find-file, set-volume, change-volume, lock-computer, media-control,
window-control, set-timer, cancel-timers, start-work-mode (work modes edited in Memory); Windows
calls through koffi (`src/main/os/input.ts`). Phase 9 (release, in progress): `pnpm dist` builds
an unsigned NSIS installer with electron-builder (`electron-builder.yml`, `docs/release.md`, ADR
0007); MIT licence; no auto-update (Settings opens the releases page); local Whisper files are
downloaded on first use, pinned by SHA-256 (`src/main/whisper-download.ts`). Still open: signing
(needs the owner's certificate) and a clean-machine install test. v0.2.0 (ADR 0008): Peb speaks
(`src/main/speaker.ts`, providers in `src/providers/tts/`, Piper downloaded on first use), chats
back when no skill fits (`src/main/conversation.ts`, memory only), Deepgram ears stream live
(`src/providers/stt/deepgram-live.ts`), and the done check stays 4 s or until Peb finishes
speaking.

v0.3.0 (in progress on branch `v0.3.0-personal-memory-conversation-orb-voice`, ADR 0009): the
brain gets an "About the user" context (`src/memory/context.ts`: date, name, About line, notes,
folder and mode names); the `remember` skill saves notes shown in Memory; the conversation is kept
in `conversation.json` and the last 12 exchanges go to the brain; the orb has a `speaking` state
and listens again after a spoken answer; the listening pill has no waveform; the ribbons move with
Peb's voice. Next in v0.3.0: the everyday skills in the roadmap (close-app, switch-to-app,
open-website, system-power, open-settings, brightness, battery, weather, date-time, notes,
screenshot), the wake word and OpenAI ears.

v0.3.1 (branch `v0.3.1-everyday-skills`, ADR 0010): seven small skills: close-app and
switch-to-app (`src/main/os/open-windows.ts`, `WM_CLOSE`, never force-quit), date-time,
battery-status, open-settings, screenshot and brightness.

v0.3.2 (released, ADR 0011): live words in the pill; Deepgram and
Hasab voices stream (`src/providers/tts/pcm.ts`, pieces played in `src/orb/speech.ts`); Hasab ears
and voice (`src/providers/hasab.ts`, one key, language and speaker in Settings); the pill wraps.
Hasab ears and Amharic answers were tried with a real key. Answers follow the chosen Hasab
language; Home has a microphone button; web apps such as Pinterest close and open on their own.

Commands: `pnpm dev` (run the app), `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`,
`pnpm format`, `pnpm dist` (Windows installer). Node 24 (see `.nvmrc`), pnpm 12.
