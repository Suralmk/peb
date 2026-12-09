# src/memory

Learning (later phases): picking up habits and writing them to memory.

Storage already exists: `memory.json` (profile, named folders, learned items) is read and written
by `src/main/store/json-store.ts` with the model in `src/shared/memory.ts`. API keys are encrypted
with Electron safeStorage by `src/main/store/key-store.ts` and never stored in plain text.
