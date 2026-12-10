# Phases 7 and 8: memory that learns, and the remaining skills: design

Agreed with the user on 2026-12-10 ("move to the next step and finish the project"). The wake
word (phase 6) waits until the user approves `onnxruntime-node`. No new dependencies here: Windows
calls go through `koffi`, which is already installed (agent-design §3).

## Phase 7: memory

Already built: profile, saved folders (looked up first by every folder skill), the editor
preference, and the Memory tab with Edit and Forget on every row.

**Missing: learning.** While "Keep learning" is on:

- When the brain picks a skill for a sentence and the skill succeeds, Peb counts it, in memory
  only (RAM), keyed by the sentence (lower case, no punctuation, single spaces).
- The second time the same sentence leads to the same skill and parameters, it becomes a
  **learned shortcut** in `memory.json`: `{ label: <sentence>, value: <what it does>,
request: { skill, params } }`. That is shown under "Things I've learned".
- From then on, that exact sentence runs the saved request directly, without the brain. That is
  faster, works offline, and the sentence is no longer sent to a cloud brain. The request still
  goes through the skill engine: registered, enabled, parameters checked.
- Learned rows can be forgotten but not edited (a request isn't something to type). "Forget
  everything" clears them. Turning "Keep learning" off stops new learning and stops using the
  shortcuts.
- At most 100 shortcuts; the oldest goes first.

## Phase 8: remaining skills

Each skill is one file in `src/skills/`, with a test, a plain result message, and capabilities
only (`src/skills/capabilities.ts`).

| Skill             | Group           | Parameters                                                                     | How                                                                                                                                                                                                                                                                                                             |
| ----------------- | --------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `find-file`       | find-files      | `name` (1–100)                                                                 | Peb's own walker over the user folders (Desktop, Documents, Downloads, Pictures, Music, Videos, saved folders): at most 6 levels and 30,000 entries, skipping hidden, `node_modules`, `.git` and `AppData`, cached for 5 minutes. One match: show it selected in Explorer. Several: name up to 3 and ask which. |
| `set-volume`      | system-controls | `level` 0–100                                                                  | Volume keys: down to 0, then up in 2 % steps (no Core Audio in v1).                                                                                                                                                                                                                                             |
| `change-volume`   | system-controls | `direction` up / down / mute                                                   | One volume key (10 % for up and down; mute toggles).                                                                                                                                                                                                                                                            |
| `lock-computer`   | system-controls | none                                                                           | `LockWorkStation`.                                                                                                                                                                                                                                                                                              |
| `media-control`   | media-windows   | `action` play-pause / next / previous / stop                                   | Media keys.                                                                                                                                                                                                                                                                                                     |
| `window-control`  | media-windows   | `action` minimize / maximize / restore / snap-left / snap-right / show-desktop | `ShowWindow` on the window in front; Win + arrow keys for snaps, Win + D for the desktop.                                                                                                                                                                                                                       |
| `set-timer`       | timers          | `minutes` 1–1440, optional `label` (0–60)                                      | A scheduler in main, saved to `timers.json` so it survives a restart. When it ends: a Windows notification, the done sound, and the orb pill.                                                                                                                                                                   |
| `cancel-timers`   | timers          | none                                                                           | Clears every running timer.                                                                                                                                                                                                                                                                                     |
| `start-work-mode` | work-modes      | `mode` (1–40)                                                                  | Work modes live in Memory: a name, apps and folders. The skill opens each with the existing app and folder capabilities. The Memory tab gets a "Work modes" section to add and remove them.                                                                                                                     |

Key presses use `keybd_event` from user32 through koffi, with fixed virtual-key codes only.

**Not in v1:** reminders at a clock time ("at 3 pm"), closing apps (needs a confirmation flow),
and the Windows Search index (it would need a query built from user text).

## Done when (build plan)

- Phase 7: "open my portfolio" resolves a saved folder, and every stored item can be seen,
  edited or forgotten in the Memory tab.
- Phase 8: every skill in the README works by typing and by voice, each with passing tests and a
  plain result message.
