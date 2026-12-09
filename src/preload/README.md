# src/preload

The safe bridges between main and the renderers, one per window, built as CommonJS (sandboxed
renderers cannot load ES module preloads). Each exposes a small typed API as `window.peb` with
`contextBridge`; the types live in `src/shared/bridge.ts`. No Node APIs leak into the renderers;
context isolation stays on.

- `app.ts`: the main window. Each method of `AppBridge` is one `invoke` to the main process
  (settings, memory, keys, folder picker, microphone settings, known links, close, version).
  Keys can be set, cleared and checked, never read back.
- `orb.ts`: `onState`, `onVisible`, `onLook`, `setInteractive`, `click`.

Each renderer reads the bridge through its own typed accessor (`src/app/peb.ts`, `src/orb/peb.ts`).
