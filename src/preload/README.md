# src/preload

The safe bridges between main and the renderers, one per window, built as CommonJS (sandboxed
renderers cannot load ES module preloads). Each exposes a small typed API as `window.peb` with
`contextBridge`; the types live in `src/shared/bridge.ts`. No Node APIs leak into the renderers;
context isolation stays on.

- `app.ts`: the main window (empty until phase 3).
- `orb.ts`: `onState`, `onVisible`, `setInteractive`, `click`.
