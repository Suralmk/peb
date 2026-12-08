# CLAUDE.md

Standing instructions for every session on Peb. Read this file first.

## 1. Project summary

- Peb is an open-source, voice-first desktop AI assistant, for Windows first (macOS and Linux later).
- It lives as a small glowing orb at the bottom center of the screen, just above the taskbar.
- Say "Hey Peb" and it opens apps, folders, a folder in VS Code, links and web searches, finds files, controls system and media, and sets timers.
- It plays a done sound when a task finishes. No spoken replies yet.
- Stack: Electron + TypeScript, React + Vite for the app window, pnpm as the package manager. Models (brain, ears, later voice) are pluggable: cloud with the user's own key, or local.

## 2. Always read first

Before any UI, copy, icon or styling work, read `docs/brand/Peb-Brand-Essentials.html` and follow it. If a request conflicts with the brand essentials, say so before doing it.

Also read `docs/architecture.md` before structural changes, and `docs/decisions/` before reversing an earlier decision.

## 3. Architecture map

| Folder | What belongs there |
|---|---|
| `docs/brand/` | Brand essentials (source of truth for look, sound, motion and voice) |
| `docs/architecture.md` | How the parts fit together |
| `docs/build-plan.md` | The 9 build phases and their "done when" lines |
| `docs/decisions/` | ADRs, one file per decision, numbered `NNNN-title.md` |
| `assets/icons/` | `Peb.ico` and PNG icons |
| `assets/sounds/` | Done sounds |
| `assets/fonts/` | Gidolinya, Inter, JetBrains Mono, with their licences |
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
- Logo top left, status (step dots or listening status) top right, nothing else in the top bar.
- The orb sits on top of every screen, then one headline and one line of help text, centred.
- One primary button per screen, solid Peb Blue `#2660F0`. Everything else is an outline or a text link.
- Inputs are pill-shaped glass (52 px, 46 px inside cards) with a label above. The placeholder is an example, never the label. Dropdown arrow 18 px from the right edge.
- Glass for surfaces (cards, inputs, pills, chips). Solid Peb Blue for actions. Solid Navy `#0A1130` for open dropdown lists and as the no-blur fallback. Never stack glass in glass more than once. No glass on light backgrounds.
- Three layers max: Night background with the glow, glass surface, solid blue action. No drop shadows on cards.
- One glow per screen, blue only, from the bottom only. No long text over its brightest part.
- Type: Gidolinya for headings, Inter for body and interface, JetBrains Mono uppercase for small labels. Sentence case headlines. Highlight at most one key word in blue.
- Gidolinya is Regular 400 only. Headings, card titles and the wordmark get a `0.022em` text stroke in `currentColor`; never bold, never synthesised bold. Size leads hierarchy: Display 96/92, H1 44/46, H2 36/42, H3 20/26 (ADR 0003).
- Logo and icons: when the mark renders at 24 px or smaller (app icon tiles 32 px and below), drop the ribbon and enlarge the face.
- Text contrast at least 4.5:1. On Night, use Sky or Ice for text, never Peb Blue text.
- Spacing on a 4 px grid (4, 8, 12, 16, 24, 28, 32, 48). Radii: pill for controls, 18 px cards, 14 px small cards.
- Motion: only the orb moves. State changes ease over 300 to 400 ms, no bouncing or flashing. Respect reduced motion.
- Voice: short, plain, first person ("I" for Peb, "you" for the user), honest. No error codes or model names up front.
- Mascot: never change its colour, eyes, ribbons or proportions; never more than one Peb on screen; no strong emotions.

## 7. Skill contract

Every skill is one TypeScript file in `src/skills/`, registered in the registry, and declares:

- **Name**: a unique, stable identifier in kebab-case (for example `open-folder`).
- **Description**: one plain sentence the LLM reads to decide when to use it.
- **Example phrases**: a few things a user might say, used for the LLM and shown in the Skills tab.
- **Parameter schema**: every parameter, its type, whether it is required and its limits. Used both to describe the tool to the LLM and to validate the LLM's answer.
- **Run function**: receives only validated parameters and the context it needs (for example memory lookups). Does one thing with fixed APIs. Never builds a shell command from text.
- **Result message**: a short, plain, first-person line for the user, for success and for failure (for example "I couldn't find that folder. Want to add it?").

A skill can be switched on or off by the user. A skill that is off is not offered to the LLM.

## 8. Naming and style conventions

- Files and folders: kebab-case (`open-folder.ts`, `glass-card.tsx`).
- React components: PascalCase (`GlassCard`).
- Functions and variables: camelCase.
- Named exports only. No default exports.
- Types and interfaces: PascalCase. Constants shared across files: UPPER_SNAKE_CASE in `src/shared/`.
- Asset files: `peb-[lockup]-[colour].[format]`, as in the brand essentials.

## 9. Definition of done

A task is done only when:

- It does what was asked, and nothing outside the task changed.
- Type-check, lint and tests were run, and the real results are reported.
- New skills and bug fixes have tests.
- UI work matches the brand essentials (use the ten-point check on page 32).
- Safety rules in section 5 still hold.
- Docs (README, architecture, ADRs, this file) are updated if behaviour or structure changed.
- Anything not run, not verified or left open is stated plainly.

## 10. Current status

Structure only. Next: phase 1.
