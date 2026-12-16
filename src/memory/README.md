# src/memory

Learning: picking up habits and writing them to memory (phase 7).

- `learning.ts`: learned shortcuts. When the same sentence leads the brain to the same skill and
  parameters twice, and the skill succeeds, Peb saves `{ label: sentence, value: result,
request }` in `memory.json`. From then on that sentence runs the request directly, without the
  brain, still through the skill engine. Counts before that are kept in RAM only. Nothing is
  learned or recalled while "Keep learning" is off. At most 100; the oldest goes first.

- `context.ts` (v0.3.0): the "About the user" section the brain gets with each request: date and
  time, name, the About line, notes from the `remember` skill, and folder and work mode names
  (never paths). Shown in Memory; the provider note says it is sent.

Storage: `memory.json` (profile, named folders, learned items, work modes, notes) is read and written by
`src/main/store/json-store.ts` with the model in `src/shared/memory.ts`. API keys are encrypted
with Electron safeStorage by `src/main/store/key-store.ts` and never stored in plain text.
