# Phase 2: shell (orb, tray, startup) — design

- **Date:** 2026-12-09
- **Build plan line:** Peb starts with Windows, the orb sits above the taskbar and can be switched
  between idle, listening, working and done by hand, and the tray can open the main window and quit.
- **Reads with:** CLAUDE.md §5, §6, §7 (desktop orb, orb artwork), ADR 0006 (idle = eyes closed),
  `docs/brand/screens/orb-*.webp`, `desktop-*.webp`.

## Intent

Give Peb its body on the desktop: the always-present orb, a tray to reach the app and quit, and
a process that starts with Windows and runs once. No voice, no skills, no screens yet; the orb's
states are switched by hand so phases 5 and 6 can drive them later through the same path.

## Goals

- Orb window: transparent, frameless, always on top, no taskbar button, never takes focus,
  click-through except on the orb itself. Centred horizontally on the primary display, the bottom
  of the ribbons on the top edge of the taskbar (work area bottom), following taskbar and display
  changes (`display-metrics-changed`, `display-added`, `display-removed`).
- Orb artwork in four states, matching `orb-idle/listening/working/done.webp`, with breathe, blink,
  ribbon drift, and reduced motion.
- Clicking the orb opens (or focuses) the main window. **(Owner's decision; in phase 6 this may
  become "start listening".)**
- Tray icon (`assets/icons/Peb.ico`) with menu: "Open Peb", "Quit Peb"; in development builds only,
  an "Orb state" radio submenu (Idle, Listening, Working, Done).
- Single instance: a second launch opens the main window of the running one.
- Start with Windows: on by default in packaged builds.
- Typed preload bridges, one per window, with every IPC input validated in main.
- **Full-screen apps:** the orb hides while a full-screen app (video, game, presentation) is in
  front, and comes back when it is not. **(Owner's decision.)**

## Non-goals

Listening pill content and waveform (phase 6; the window leaves room for it), done sound (phase 6),
orb size/position/idle settings UI (phase 3), Glow setting, wake word, any screen content.

## Anti-goals

- The orb must never steal focus from the user's app or block clicks around it.
- No background, card or shadow around the orb; only its own glow.
- Never more than one Peb on screen (the main window shows no orb in this phase).

## Approaches (orb rendering)

| Approach | Trade-off | |
|---|---|---|
| **Layered CSS** | GPU-composited transforms and blur, transparent-window friendly, states ease with CSS transitions, reduced motion via media query. | **Chosen** (Claude's call; owner delegated) |
| Canvas 2D | Full pixel control, but hand-written drawing/blur/animation, more CPU, harder reduced motion. | Rejected |
| Brand images + rotation | Fastest, but ribbons are baked in; cannot drift independently or speed up while working. | Rejected |

## Design

### Processes and files

- `src/main/index.ts`: app lifecycle only (single-instance lock, ready, quit). Closing the main
  window does not quit; only "Quit Peb" quits.
- `src/main/orb-window.ts`: creates the orb window, positions it, handles click-through and IPC.
- `src/main/orb-bounds.ts` (pure): `computeOrbBounds(workArea)` → window rectangle.
- `src/main/orb-state.ts` (pure, timer injected): current state; `done` returns to `idle` after
  **1500 ms**; any new state cancels that timer.
- `src/main/app-window.ts`: create-or-focus the main window (hidden at start, not created until needed).
- `src/main/tray.ts` + pure `buildTrayMenuTemplate(opts)`.
- `src/main/startup.ts` (pure, setter injected): `applyStartWithWindows(enabled, isPackaged, set)`;
  only packaged builds register a login item.
- `src/shared/orb.ts`: `OrbState` type, `ORB_STATES`, `isOrbState(value): value is OrbState`.
- `src/shared/ipc.ts`: channel name constants.
- `src/preload/orb.ts` → `window.peb.orb`: `onState(cb)`, `setInteractive(boolean)`, `click()`.
- `src/preload/app.ts` → `window.peb` (empty for now). Both built as CommonJS (sandbox).
- `src/orb/index.html`, `src/orb/main.ts`, `src/orb/orb.css`: plain TypeScript, no React (the
  window is always running; keep it light). The root element carries `data-state`.

### Orb window geometry (Medium, the only size in this phase)

- Orb box 77 px (core 56 px = 73 percent of the box); ribbons and glow drawn in a canvas 150 percent
  of the box (115 px), offset -25 percent, as in the brand file. Listening scales 1.3x.
- Window: **680 x 240** px, transparent (wide enough for the listening pill to grow to the
  640 px column in phase 6; everything outside the orb is click-through). Orb anchored bottom-centre so the ribbons' bottom sits on
  the window's bottom edge; space above is reserved for the listening pill (360 x 58, 12 px gap).
- Window bottom = work area bottom; horizontally centred in the work area. Recomputed on display
  events. Uses the primary display. If the taskbar is on the left, right or top, the orb still sits
  at the bottom centre of the work area (Claude's call).
- `focusable: false`, `skipTaskbar: true`, `alwaysOnTop: true`, `resizable: false`,
  `hasShadow: false`, `transparent: true`, `frame: false`, `backgroundColor: "#00000000"`.
- Click-through: `setIgnoreMouseEvents(true, { forward: true })` by default; the renderer reports
  pointer enter/leave on the core and calls `setInteractive`, and main toggles ignore accordingly.

### Orb artwork (CSS, tokens from `src/app/styles/tokens.css` reused)

- Core: radial gradient lit from the top (`#2050D3` top, `#183FB8` centre, `#0B2580` bottom) with
  a soft darker rim.
- Eyes: two white rounded pills with a faint white glow. Idle: short horizontal dashes, dimmer.
  Listening: taller and brighter. Working: open. Done: eyes fade out, a white check fades in.
- Ribbons: three heavily blurred bands on a tilted ellipse: pale sky-white top left, Cyan `#22D3EE`
  right, Peb Blue to Sky bottom. Rotation 9 s, 13 s, 17 s per turn; working runs them faster.
- Motion: breathe 100 to 105 percent every 5 s; blink 0.1 s about every 5 s (open-eye states);
  state changes ease 350 ms; no bounce or flash. `prefers-reduced-motion: reduce`: no breathe, no
  drift, no blink; only the eyes change.
- Checked by screenshot against each `orb-*.webp` (same state, side by side).

### Full-screen detection

- New dependency **koffi 3.3.8** (owner approved; the Windows API library already planned in the
  agent design). 3.3.8 rather than 3.4.1 because 3.4.1 is 3 days old.
- `src/main/os/fullscreen.ts`: calls `SHQueryUserNotificationState` (shell32) through koffi. The
  orb is hidden for `QUNS_BUSY` (2), `QUNS_RUNNING_D3D_FULL_SCREEN` (3) and
  `QUNS_PRESENTATION_MODE` (4); shown otherwise. The pure part,
  `shouldHideForNotificationState(state: number): boolean`, is unit-tested.
- Polled every **1000 ms** from main; the orb fades out and in over 350 ms (no flash). If the call
  fails (missing API), the orb stays visible.
- Fixed API, fixed arguments, no strings from anywhere: safety rule 3 holds.

### Tray

- Icon `Peb.ico`, tooltip "Peb".
- Menu: "Open Peb" · (dev only) "Orb state" ▸ Idle / Listening / Working / Done · separator ·
  "Quit Peb". Left-click on the tray icon opens the main window.

### Start with Windows

- Packaged builds: `app.setLoginItemSettings({ openAtLogin: true })` once, on the first start.
  "First start" is remembered in `<userData>/state.json` (`{ "startupInitialised": true }`),
  read and written by a small hand-written module `src/main/local-state.ts` (no dependency;
  invalid or missing file = defaults). This way a later "off" in Settings (phase 3) is never undone.
- Development builds do nothing, so the dev machine's startup list is not polluted.
- **Consequence for the "done when" line:** "starts with Windows" can only be truly checked with
  a packaged build (phase 9). In phase 2 it is covered by a unit test of `applyStartWithWindows`
  plus reading `app.getLoginItemSettings()`; the end-to-end check moves to phase 9's install test.

## Testing

- Unit (Vitest): `shouldHideForNotificationState`, `local-state` read/write (temp dir, corrupt
  file → defaults), `computeOrbBounds` (centre, taskbar at bottom with different heights, scaled
  work area, odd widths round to whole pixels), `isOrbState`, orb state timer (done → idle after
  1500 ms, cancelled by a new state; fake timers), `buildTrayMenuTemplate` (dev vs packaged items),
  `applyStartWithWindows` (packaged only).
- Runtime: `pnpm dev`, then a script on Node's built-in `fetch`/`WebSocket` over the DevTools
  protocol (no new dependency): orb window exists, is transparent,
  `window.peb.orb` present and no Node globals; screenshots of all four states compared by eye, side by side,
  with the brand images (rendered over a dark test background); tray state switching; orb click opens the main window; second launch focuses it;
  a full-screen video hides the orb and leaving it brings the orb back.

## Left to the builder

Exact CSS for the ribbons' gradients, blur radii and tilt; eye pill dimensions; which IPC helper
shapes are used; file split inside `src/orb/`.
