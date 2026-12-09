# Phase 3: Screens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setup flow and the four app tabs, with choices saved locally, keys encrypted, orb look settings live, and the desktop orb hidden while the main window is open.

**Architecture:** Data types, defaults and validators in `src/shared/`; JSON stores and key store in `src/main/store/`; one IPC module validating every call; React screens from shared glass components; the orb artwork shared by both renderers.

**Tech Stack:** unchanged (no new dependencies).

**Spec:** `docs/superpowers/specs/2026-12-09-phase-3-screens-design.md`

## Global Constraints

- No new dependencies. Named exports. Strict TS. Renderers sandboxed; keys never reach a renderer.
- Validators reject invalid input (return an error), never coerce.
- Brand: one column 520–640 px; one primary button per screen; inputs 52 px (46 in cards); radii pill / 18 / 14; Gidolinya 400 + 0.022em stroke for headings; Cabin body; no drop shadows on cards; one bottom glow; 4 px spacing grid; text on Night in Sky/Ice/White/Haze only.
- Orb core sizes in the window: 140 (Welcome, Done, Home), 92 (About you), 64 (others).

## Review Focus

1. **Corrupt or hand-edited settings/memory files** → defaults, app still opens (store tests).
2. **Key leakage** → key never in settings.json, logs or IPC replies (key store test + grep at runtime).
3. **Setup interrupted** → reopening resumes the saved step (progression test + runtime restart).
4. **Out-of-range values from the renderer** (unknown provider, size "huge", 10 000-char name) → rejected (validator tests).
5. **Desktop orb never returns** after the main window is closed while full screen is also active → visibility rule test combining reasons.

---

### Task 1: Shared data model

**Files:** `src/shared/settings.ts`, `src/shared/memory.ts`, `src/shared/skills-catalog.ts`; tests `tests/unit/settings-model.test.ts`, `tests/unit/memory-model.test.ts`.

**Interfaces (produces):**
- `Settings` type with fields: `brain: BrainProvider` (`"openai"|"anthropic"|"gemini"|"ollama"`), `ears: EarsProvider` (`"whisper-local"|"openai"|"deepgram"`), `wakeWord: string` (1–40), `sensitivity: "strict"|"balanced"|"relaxed"`, `doneSound: "chime"|"pop"|"silent"`, `skills: Record<SkillGroupId, boolean>`, `orb: { position: "left"|"center"|"right"; size: "small"|"medium"|"large"; glow: "soft"|"normal"|"bright"; idle: "visible"|"fade"|"hide" }`, `startWithWindows`, `notifications`, `learn: boolean`, `shortcut: string` (1–40), `setup: { completed: boolean; step: SetupStep }` with `SetupStep = 0..6` (0 welcome, 6 done).
- `DEFAULT_SETTINGS` (openai, whisper-local, "Hey Peb", balanced, chime, all skills on, center/medium/normal/visible, true, true, true, "Ctrl + Alt + Space", `{completed:false, step:0}`).
- `validateSettings(value: unknown): Result<Settings>`; `applySettingsPatch(current: Settings, patch: unknown): Result<Settings>` (deep-merge one level for `orb`, `skills`, `setup`); `type Result<T> = { ok: true; value: T } | { ok: false; error: string }` in `src/shared/result.ts`.
- `Memory` = `{ profile: { name: string (0–60); editor: "vscode"|"cursor"|"jetbrains"|"none"; browser: string (0–60, default "System default") }; folders: { name: string (1–40); path: string (1–260) }[] (max 50, unique names case-insensitive); learned: { label: string; value: string }[]; keepLearning: boolean }`, `DEFAULT_MEMORY`, `validateMemory`, `applyMemoryPatch`.
- `SKILL_GROUPS`: 8 `{ id, title, example }` in screenshot order; ids `open-apps, open-folders, links-search, find-files, system-controls, timers, media-windows, work-modes`.

- [ ] Tests first: defaults validate; unknown brain `"gpt"` rejected; `orb.size:"huge"` rejected; wakeWord `""` and 41 chars rejected; unknown top-level key rejected; patch `{orb:{size:"large"}}` keeps other orb fields; patch `{setup:{step:7}}` rejected; memory: 61-char name rejected; duplicate folder names (`"Portfolio"`,`"portfolio"`) rejected; 51 folders rejected; folder path `""` rejected.
- [ ] Run → fail; implement; run → pass; typecheck, lint; commit `feat: add settings and memory data model`.

### Task 2: Stores and key storage

**Files:** `src/main/store/json-store.ts`, `src/main/store/key-store.ts`; tests `tests/unit/json-store.test.ts`, `tests/unit/key-store.test.ts`. Replace `local-state.ts` atomic write with the shared helper.

**Interfaces:**
- `createJsonStore<T>(file: string, defaults: T, validate: (v: unknown) => Result<T>): { get(): T; set(next: T): Result<T>; reset(): T }` — reads once; corrupt/invalid → defaults; `set` validates then writes atomically (`file.tmp` + rename); write failure returns `{ok:false}` and keeps memory copy unchanged.
- `createKeyStore(dir: string, crypto: { isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string }): { set(provider: string, key: string): Result<true>; clear(provider: string): void; has(provider: string): boolean; read(provider: string): string | undefined }` — provider must match `/^[a-z-]{2,20}$/`; key 8–500 chars, no whitespace; refuses (`ok:false`) when encryption unavailable; `read` is main-only (not on the bridge).

- [ ] Tests first: missing file → defaults; `"{oops"` → defaults; invalid shape → defaults; set valid → file content equals value, no `.tmp` left; set invalid → error, file unchanged; key store with fake crypto (reverses string): file bytes ≠ plain key; `has` true after set; `clear` removes; bad provider `"../x"` rejected; encryption unavailable → error, no file.
- [ ] Run → fail; implement; pass; commit `feat: add local stores and encrypted key storage`.

### Task 3: Orb look and visibility rules

**Files:** modify `src/main/orb-bounds.ts`, `src/main/orb-visibility.ts` (or new `orb-presence.ts`), `src/shared/orb.ts` (+ `OrbLook`); tests extend `orb-bounds.test.ts`, new `orb-presence.test.ts`.

**Interfaces:**
- `computeOrbBounds(workArea: Rectangle, position: OrbPosition = "center"): Rectangle` — left: x = workArea.x + 16; right: x = workArea.x + workArea.width − 680 − 16 … but the orb sits at the window's centre, so for left/right the window is offset so the **orb centre** is 16 + 75 px from the edge: left x = workArea.x + 16 + 75 − 340; right mirrored. (Window may extend off-screen; Electron allows it.)
- `type OrbLook = { size: OrbSize; glow: OrbGlow; idle: OrbIdle }`; sizes scale 0.8 / 1 / 1.25; glow opacity 0.6 / 1 / 1.35.
- `shouldShowOrb(r: { fullscreen: boolean; appWindowOpen: boolean; idleHidden: boolean }): boolean` — false if any is true.

- [ ] Tests first: center unchanged from phase 2 values; left at 1280×752 → x = 16+75−340 = −249; right → 1280−16−75−340 = 849; `shouldShowOrb` truth table (all false → true; each true → false; app closed while fullscreen → false, then fullscreen ends → true).
- [ ] Implement; orb renderer applies `data-size`, `data-glow`, `data-idle` (fade = 50 % opacity in idle state); pass; commit `feat: apply orb look settings and hide orb while the app is open`.

### Task 4: Bridge and main wiring

**Files:** `src/shared/bridge.ts`, `src/shared/ipc.ts`, `src/preload/app.ts`, `src/main/app-ipc.ts`, `src/main/index.ts`, `src/main/app-window.ts`, `src/main/startup.ts`; test `tests/unit/app-ipc.test.ts` (pure handler functions with fake deps).

**Interfaces:** `AppBridge` = `{ settings: { get(): Promise<Settings>; update(patch: unknown): Promise<Result<Settings>> }; memory: { get(): Promise<Memory>; update(patch: unknown): Promise<Result<Memory>>; forgetAll(): Promise<Memory> }; keys: { set(provider: string, key: string): Promise<Result<true>>; clear(provider: string): Promise<void>; has(provider: string): Promise<boolean> }; pickFolder(): Promise<{ name: string; path: string } | null>; openMicrophoneSettings(): Promise<void>; openLink(id: "repo" | "contributing"): Promise<void>; closeWindow(): Promise<void>; version(): Promise<string> }`.
- Handlers built by `createAppHandlers(deps)` so they are testable; registered with `ipcMain.handle`, sender must be the app window.
- Settings changes: orb look → orb window; `startWithWindows` → `setLoginItemSettings` (packaged only); setup completion just saves.
- First start with `setup.completed === false` → open app window. App window open/closed/minimised → orb presence.

- [ ] Tests first: `openLink("evil")` rejected; `keys.set("openai", "short")` rejected; settings update with bad patch returns error and does not call `save`; update with `orb.size` calls `onOrbLook`; `startWithWindows:false` calls `setLoginItem(false)` only when packaged.
- [ ] Implement + wire; `pnpm build`; commit `feat: connect the main window to saved settings, memory and keys`.

### Task 5: Components and layout

**Files:** `src/app/components/*.tsx` + `components.css`, `src/app/components/orb.tsx` (shares `src/orb/orb-art.css` extracted from `src/orb/orb.css`), `logo.tsx`, `src/app/layout/*.tsx`, `src/app/greeting.ts` (+ test `tests/unit/greeting.test.ts`: 5→"Good morning", 12→"Good afternoon", 18→"Good evening", 23→"Good evening", 3→"Good evening"; with name "Sami" → "Good evening, Sami").
- [ ] Greeting test first → fail → implement → pass. Build components to the brand rules; commit `feat: add glass components, layout and in-window orb`.

### Task 6: Setup screens

**Files:** `src/app/onboarding/*.tsx`, `src/app/onboarding/steps.ts` (+ test: `nextStep(0)=1 … nextStep(5)=6`, `nextStep(6)=6`, `prevStep(1)=0`, `prevStep(0)=0`), `src/app/onboarding/disclosure.ts` (+ test: openai+whisper-local → "What you ask is sent to OpenAI to understand it. Your voice stays on this computer."; ollama+whisper-local → "Everything stays on this computer."; anthropic+deepgram → "What you ask is sent to Anthropic, and your voice to Deepgram.").
- [ ] Tests first → fail → implement → pass. Screens per spec; each step saves `setup.step`; Done sets `completed` and closes the window. Commit `feat: add the welcome screen and setup steps`.

### Task 7: App tabs

**Files:** `src/app/screens/home.tsx`, `skills.tsx`, `memory.tsx`, `settings.tsx`, `src/app/app.tsx` (router by state).
- [ ] Build per spec; skills search filters by title/example (case-insensitive); forget-everything confirm in app. Commit `feat: add home, skills, memory and settings tabs`.

### Task 8: Verify and document

- [ ] Runtime: screenshots of all 11 screens vs brand images, setup resume after restart, key file not plain text, desktop orb fades with window, orb look changes apply. Fix differences.
- [ ] Docs: CLAUDE.md §11 and §7 status line, architecture (stores, keys, bridge), READMEs of touched folders. Commit `docs: record phase 3 screens`.
