# Phase 2: Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The desktop orb (four states, above the taskbar, click-through, hides for full-screen apps), the tray, single instance and start with Windows.

**Architecture:** Main process modules in `src/main/` with pure, unit-tested cores (bounds, state timer, tray template, startup, local state, full-screen rule). Two renderer pages (`src/app/`, `src/orb/`) and two CommonJS preloads. The orb is plain TypeScript + CSS.

**Tech Stack:** as phase 1, plus koffi 3.3.8.

**Spec:** `docs/superpowers/specs/2026-12-09-phase-2-shell-design.md`

## Global Constraints

- Phase 1 constraints hold (pnpm only, strict TS, named exports, sandboxed renderers, CJS preloads).
- Only new dependency: `koffi@3.3.8`.
- IPC: every value from a renderer is validated in main; unknown values are ignored.
- Orb window 680 x 240, bottom on work-area bottom, centred; Medium orb box 77 px, core 56 px, canvas 115 px, listening 1.3x.
- Done → idle after 1500 ms. Full-screen poll 1000 ms; hide for notification states 2, 3, 4.
- Motion: breathe 5 s 100–105 %, blink 0.1 s ~5 s, ribbons 9/13/17 s, state ease 350 ms; reduced motion = eyes only.

## Review Focus

1. **Focus theft:** the orb must never activate (focusable false, `showInactive`) — checked at runtime: typing in another app continues after orb appears/changes state.
2. **Click-through leaks:** transparent area must not swallow clicks — runtime check: `setIgnoreMouseEvents(true, {forward:true})` is the default and only core hover flips it.
3. **Display change while running:** taskbar resize / resolution change — `computeOrbBounds` tests cover different work areas; runtime handler re-applies bounds.
4. **Corrupt or missing state.json:** must fall back to defaults, never crash — unit test in Task 2.
5. **koffi load failure:** full-screen check must fail safe (orb stays visible) — unit test with a throwing query in Task 2.

---

### Task 1: Pure cores — orb state, bounds, tray menu

**Files:** Create `src/shared/orb.ts`, `src/shared/ipc.ts`, `src/main/orb-state.ts`, `src/main/orb-bounds.ts`, `src/main/tray-menu.ts`. Tests `tests/unit/orb-state.test.ts`, `tests/unit/orb-bounds.test.ts`, `tests/unit/tray-menu.test.ts`.

**Interfaces (produces):**
- `type OrbState = "idle" | "listening" | "working" | "done"`; `ORB_STATES: readonly OrbState[]`; `isOrbState(v: unknown): v is OrbState`.
- `IPC = { orbState: "orb:state", orbSetInteractive: "orb:set-interactive", orbClick: "orb:click", orbVisible: "orb:visible" } as const`.
- `createOrbStateController(onChange: (s: OrbState) => void, timers?: { set: typeof setTimeout; clear: typeof clearTimeout }): { get(): OrbState; set(s: OrbState): void; dispose(): void }` — `DONE_TO_IDLE_MS = 1500`.
- `ORB_WINDOW_SIZE = { width: 680, height: 240 }`; `computeOrbBounds(workArea: Rectangle): Rectangle` (integers, centred, bottom on work-area bottom).
- `buildTrayMenuTemplate(o: { isDev: boolean; current: OrbState; onOpen(): void; onQuit(): void; onState(s: OrbState): void }): MenuItemConstructorOptions[]`.

- [ ] Tests first: `isOrbState("done")` true, `"sleep"`/`1`/`undefined` false. Controller: starts idle; `set("done")` → onChange done, after 1499 ms still done, at 1500 ms idle; `set("done")` then `set("working")` before 1500 → stays working after 2000 ms. Bounds: workArea `{x:0,y:0,width:1280,height:752}` → `{x:300,y:512,width:680,height:240}`; `{x:0,y:0,width:1920,height:1032}` → `{x:620,y:792,...}`; offset area `{x:1920,y:0,width:1366,height:728}` → `{x:2263,y:488,...}`; odd width 1281 → x is integer (300). Tray: dev has labels `["Open Peb","Orb state","separator","Quit Peb"]` with 4 radio items, checked = current; packaged has `["Open Peb","separator","Quit Peb"]`.
- [ ] Run `pnpm test` → fails (modules missing). Implement. `pnpm test` → pass.
- [ ] `pnpm typecheck && pnpm lint` → pass. Commit `feat: add orb state, bounds and tray menu cores`.

### Task 2: Local state, startup, full-screen rule (+ koffi)

**Files:** Create `src/main/local-state.ts`, `src/main/startup.ts`, `src/main/os/fullscreen.ts`. Tests `tests/unit/local-state.test.ts`, `tests/unit/startup.test.ts`, `tests/unit/fullscreen.test.ts`.

**Interfaces:**
- `type LocalState = { startupInitialised: boolean }`; `readLocalState(file: string): LocalState`; `writeLocalState(file: string, s: LocalState): void`.
- `initStartWithWindows(o: { isPackaged: boolean; state: LocalState; setLoginItem(open: boolean): void }): LocalState` — returns the new state; only packaged + not initialised calls `setLoginItem(true)` and returns `{startupInitialised:true}`.
- `shouldHideForNotificationState(state: number): boolean` (2,3,4 → true).
- `createFullscreenWatcher(query: () => number, onChange: (hidden: boolean) => void, intervalMs = 1000, timers?): { dispose(): void }` — query throwing → treated as not hidden; onChange only on change.
- `queryUserNotificationState(): number` (koffi, `shell32.dll` `SHQueryUserNotificationState(_Out_ int*)`), lazily loaded.

- [ ] Tests first: local state — missing file → `{startupInitialised:false}`; `"{not json"` → defaults; `{"startupInitialised":"yes"}` → defaults; write then read round-trips (temp dir via `fs.mkdtempSync`). Startup — dev never calls setter; packaged first run calls `setLoginItem(true)` once and returns initialised; packaged already initialised → no call. Full-screen — 2,3,4 true; 0,1,5 false; watcher with fake timers: query 1 → 3 → 3 → 1 gives onChange(true) then onChange(false) only; throwing query → no onChange(true).
- [ ] Run → fail. `pnpm add koffi@3.3.8` (approve its build script if pnpm asks). Implement. Run → pass. Quick node check that `queryUserNotificationState()` returns a number on this machine.
- [ ] typecheck, lint. Commit `feat: add local state, start with Windows and full-screen detection`.

### Task 3: Windows, preloads, tray and lifecycle

**Files:** Modify `electron.vite.config.ts` (preload inputs `app`, `orb`; renderer root `src`, inputs `src/app/index.html`, `src/orb/index.html`), `src/main/index.ts`, `src/main/window-options.ts` (+ `createOrbWindowOptions(preload)`), tests `tests/unit/window-options.test.ts`. Create `src/main/app-window.ts`, `src/main/orb-window.ts`, `src/main/tray.ts`, `src/preload/app.ts`, `src/preload/orb.ts` (delete `src/preload/index.ts`), `src/orb/index.html`, `src/orb/main.ts` (minimal: renders state into `data-state`), `src/orb/orb.css` (stub).

**Interfaces:**
- `createOrbWindowOptions(preloadPath: string): BrowserWindowConstructorOptions` — transparent, frameless, `focusable:false`, `skipTaskbar:true`, `alwaysOnTop:true`, `resizable:false`, `hasShadow:false`, `show:false`, `backgroundColor:"#00000000"`, size `ORB_WINDOW_SIZE`, sandboxed webPreferences.
- Preload `window.peb.orb`: `onState(cb: (s: OrbState) => void): void`, `onVisible(cb: (v: boolean) => void): void`, `setInteractive(on: boolean): void`, `click(): void`. Type declared in `src/shared/bridge.ts`.
- Renderer URLs: dev `${ELECTRON_RENDERER_URL}/app/index.html` and `/orb/index.html`; prod `out/renderer/app/index.html`, `out/renderer/orb/index.html`.

- [ ] Tests first for `createOrbWindowOptions` (each flag above; sandbox/contextIsolation/no nodeIntegration). Run → fail. Implement → pass.
- [ ] Wire main: single-instance lock (`second-instance` → app window), orb window shown with `showInactive`, ignore mouse events forward by default, IPC handlers validate (`isOrbState`, boolean), display events re-apply `computeOrbBounds(screen.getPrimaryDisplay().workArea)`, tray, startup with `local-state` at `app.getPath("userData")/state.json`, full-screen watcher → `orb:visible`. App window created on demand, closing it does not quit; `window-all-closed` no longer quits.
- [ ] `pnpm build` → out/preload/app.cjs, orb.cjs; out/renderer/app/index.html, orb/index.html. `pnpm dev` → orb window present at expected bounds, tray present, orb click opens app window (CDP check).
- [ ] typecheck, lint, test. Commit `feat: add orb window, tray, single instance and startup`.

### Task 4: Orb artwork

**Files:** `src/orb/orb.css`, `src/orb/main.ts`, `src/orb/index.html`.

- [ ] Build layered CSS per spec (core gradient, eyes per state, check for done, 3 ribbons, breathe/blink, working speed-up, 350 ms transitions, reduced motion, visibility fade). Pointer enter/leave on core → `setInteractive`; click on core → `click()`.
- [ ] Screenshot each state over a dark test background through CDP; compare side by side with `orb-*.webp`; iterate until they read as the same Peb.
- [ ] typecheck, lint, test. Commit `feat: draw the orb and its four states`.

### Task 5: Docs

- [ ] Update `CLAUDE.md` §11, `docs/architecture.md` (preloads, full-screen hide), `docs/build-plan.md` phase 2 "done when" note (start with Windows end-to-end check in phase 9), `src/orb/README.md`, `src/preload/README.md`. Commit `docs: record phase 2 shell`.
