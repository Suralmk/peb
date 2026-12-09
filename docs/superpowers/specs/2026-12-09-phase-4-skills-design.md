# Phase 4: skill engine and first skills — design

- **Date:** 2026-12-09
- **Build plan line:** each first skill runs from a typed test call with validated parameters,
  rejects invalid parameters with a plain message, and has passing unit tests.
- **Reads with:** CLAUDE.md §5 and §8, ADR 0002, `docs/agent-design.md`.

## Intent

Make Peb do things. A small engine runs one registered, enabled skill with checked parameters,
using fixed APIs only. Five first skills: open app, open folder, open folder in editor, open link,
web search. Typing on Home already works through a simple phrase matcher, so the skills can be
tried by hand before the brain (phase 5) exists. The matcher stays afterwards as an instant,
offline fast path for easy phrases.

## Decisions

- **Phrase matcher on Home (Claude's pick, owner said "do what you think is best").** Fixed
  patterns produce the same `{ skill, params }` a model would, and go through exactly the same
  checks. Anything it does not recognise gets: "I can't understand that yet. Try "open
  Downloads" or "search YouTube for lo-fi"."
- **No new dependency.** Parameter schemas are a small in-house builder (`src/skills/schema.ts`):
  string (min, max), enum, integer (min, max). Each schema validates and can produce JSON Schema
  for phase 5.
- **Apps:** one source, `Get-StartApps`, run once in the background at start through a fixed
  PowerShell command (no user text), cached; refreshed when a name is not found (at most once a
  minute). Launch: `execFile("explorer.exe", ["shell:AppsFolder\\" + appId])`, the AppID always
  taken from the index, never from the request. Entries named like uninstallers are dropped.
- **Name matching** (apps and folders): exact (case-insensitive) wins; else one entry starting
  with the name; else one entry containing it. Several candidates: "I found a few: Word, WordPad.
  Which one?" (no guessing). None: "I couldn't find an app called X."
- **Folders:** named folders from Memory, then known folders (Desktop, Documents, Downloads,
  Music, Pictures, Videos via `app.getPath`). The resolved real path must exist, be a folder, and
  sit inside the user's home folder or a folder the user added. Opened with `shell.openPath`.
- **Editors:** VS Code and Cursor started directly (`Code.exe`, `Cursor.exe` from their standard
  install folders, user then machine). `.cmd` launchers are never used (they need a shell).
  JetBrains and None: "I can't open folders in JetBrains yet." / "Pick a code editor in Memory
  first." The editor can also be named in the request ("in Cursor").
- **Links:** `http:` and `https:` only, max 2000 characters, opened with `shell.openExternal`.
  A bare domain ("github.com") gets `https://`.
- **Search:** fixed providers Google (default), YouTube, Bing, DuckDuckGo, GitHub, Wikipedia;
  the query (1–200 characters) is always `encodeURIComponent`-escaped into a fixed URL.
- **On/off:** each skill belongs to one of the 8 skill groups from setup; a skill whose group is
  off is refused ("That skill is turned off. You can turn it on in Skills.") and, later, not
  offered to the model.
- **Orb and Recent:** while a skill runs the orb shows working, then done (back to idle after
  1.5 s); on failure it returns to idle. Each run is logged locally (time, skill, the result line,
  success) in `<userData>/activity.json`, last 50 entries; Home's Recent shows the latest 5. No
  parameters or paths are logged beyond the user-facing result line. The done sound waits for
  phase 6.
- One action per request; results are never sent to a model.

## Engine

`runSkill(request: unknown, ctx)` in the main process:

1. `request` must be `{ skill: string, params: object }`.
2. Skill registered? Else "I don't know how to do that yet."
3. Group enabled? Else the "turned off" line.
4. Params validated against the schema; any error returns a plain message, never fixes up.
5. `run(params, ctx)` with capabilities only (apps, folders, editors, links). Every skill returns
   `{ ok, message }` in first person. Thrown errors become "Something went wrong. I couldn't do
   that." and are logged to the console without parameters.

Capabilities (`src/main/capabilities/`) are the only code touching the OS; skills receive them
through `ctx`, so tests use fakes.

## Bridge

`AppBridge.ask(text)` → matcher → engine → `{ ok, message }`; `AppBridge.activity()` → recent
entries; `AppBridge.runSkill(request)` exists for tests and the developer tray, refused in
packaged builds.

## Testing

Unit: schema builder (each type, limits, unknown keys, JSON Schema output), engine steps
(unknown, disabled, invalid, throw), each skill with fake capabilities (valid, invalid, not found,
ambiguous), matcher phrases (each skill, editor named, unknown text), name matching, path policy
(outside home, missing, file not folder, `..`, junction pointing outside), link scheme rejection
(`file:`, `javascript:`), search URL escaping, app index parsing and uninstaller filtering,
activity log cap. Runtime: each skill from Home in the running app.

## Non-goals

Model calls, voice, confirmation prompts (no first skill is risky), find files, system controls,
timers, closing apps, JetBrains.
