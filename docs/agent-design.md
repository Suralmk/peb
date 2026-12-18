# Agent design: how Peb turns words into actions

- **Status:** Proposed (open decisions at the end)
- **Date:** 2026-12-08
- **Applies to:** phase 4 (skill engine), phase 5 (brain), phase 8 (remaining skills)

Core rule (ADR 0002): **the model never touches the computer.** It picks one skill from a fixed
list and fills in its parameters. Peb's own code validates them and performs the action with
fixed, specific Windows and Electron APIs.

## 1. Request flow

```
"Hey Peb, open my portfolio in VS Code"
   │
   ├─ Ears (STT) ──► text
   │
   ├─ Local fast path (optional): exact known app or folder name? ──► skip the LLM
   │
   ├─ Brain (LLM) receives: the text + the ENABLED skills as tools
   │      ◄── returns ONE tool call: open-folder-in-editor { folder: "portfolio" }
   │
   ├─ Skill engine (main process):
   │      1. Skill registered and enabled?                   no → refuse
   │      2. Parameters pass the schema?                     no → plain error
   │      3. Resolve names to real things                    ("portfolio" → D:\projects\portfolio, exists)
   │      4. Policy check                                    (allowed roots; risky → confirm)
   │      5. Run with fixed APIs                             (never through a shell)
   │
   └─ Orb: working → done + done sound + short result message
```

- **One action per request (v1).** The skill's result is never sent back to the model, so file
  names or file contents cannot steer it (prompt injection).
- **Disambiguation without the model.** If "find my CV" matches several files, Peb shows the
  choices in the pill and the user picks one. No second model call.
- Skills run **only in the main process**. Renderers reach them through the preload bridge.
- Providers translate the skill list into their own tool format (OpenAI, Anthropic and Ollama all
  support tool calling). Models without tool calling fall back to JSON output validated by the
  same schema.

## 2. Skill shape

One file per skill in `src/skills/`. Illustrative shape, not final code:

```ts
export const openFolderInEditor = defineSkill({
  name: "open-folder-in-editor",
  description: "Open a folder the user named in their code editor.",
  examples: ["Open my portfolio in VS Code", "Open downloads in Cursor"],
  params: z.object({ folder: z.string().min(1).max(200) }), // validates AND describes the tool to the LLM
  risk: "safe",                                             // "safe" | "confirm"
  async run({ folder }, ctx) {
    const path = await ctx.folders.resolve(folder);         // memory + known folders, must exist and be allowed
    await ctx.launch.editor(ctx.profile.editor, [path]);    // execFile with an argument array, no shell
    return ctx.ok(`Opened ${folder} in ${ctx.profile.editorName}`);
  },
});
```

Skills never call OS APIs directly. They use a small set of **capabilities** passed in `ctx`
(folders, apps, launch, files, media, windows, timers, memory). Only these capability modules touch
the system, so they are the places to review and harden.

## 3. Abilities on Windows

| Ability | Approach | Notes |
|---|---|---|
| Open a folder | Electron `shell.openPath(path)` (Explorer) | Path comes from memory (named folders) or known folders via `app.getPath` (Documents, Downloads, Desktop...). Must exist and be inside allowed roots. |
| Navigate folders ("go into src", "go back") | Peb keeps a current-folder context; relative steps are resolved, checked, then opened. `shell.showItemInFolder` highlights a file. | Steps that leave allowed roots (`..`, junctions, symlinks) are rejected after resolving the real path. |
| Open folder in VS Code / Cursor | `execFile(editorPath, [folder])` | Editor path found once (known install paths or PATH) and stored in memory. |
| Open an app | **App index** built from Start Menu shortcuts (`%ProgramData%` and `%AppData%` Start Menu folders) plus Store apps from `Get-StartApps` (fixed script, no user input). Launch the `.lnk` with `shell.openPath`, or Store apps via `explorer.exe shell:AppsFolder\<AUMID>`. | The model chooses a name from the index; it never supplies an executable path. Spike: refresh speed of the index. |
| Close an app | List the taskbar's windows (user32), match the name to the program or window title, then post `WM_CLOSE` to each window of that app, like its ✕ button, so it can prompt to save (ADR 0010) | No confirmation while Peb never force-quits. Never Peb, the desktop, taskbar, Start or Search. Force-kill, if ever, only after a confirmation. |
| Find files | v1: query the **Windows Search index** (already built, fast). Fallback: Peb's own walker over user folders with a cache. | Spike: best way to query the index from Node. Default scope: user folders only. |
| Links and web search | `shell.openExternal(url)`; searches use a fixed list of providers (Google, YouTube...) with `encodeURIComponent` on the query | Only `http(s)`. No `file:`, `javascript:` or custom schemes. |
| Volume, mute, play/pause, next | Media virtual keys and the Windows Core Audio API through an FFI library | No built-in Node or Electron API. Dependency decision below. |
| Windows (minimise, focus, snap) | user32 functions through the same FFI library | Phase 8. |
| Timers and reminders | Scheduler in the main process, persisted to disk, Electron `Notification` | No OS access needed. |
| Work modes | A saved list of app/folder steps (edited in Memory); the skill runs the existing open skills | The model only gives the mode name. |

## 4. Safety layers

1. **Allowlist:** only registered, enabled skills are offered and accepted.
2. **Schema validation:** every parameter, with type, length and format limits.
3. **Names, not paths:** the model gives names; Peb resolves them against its own indexes. Raw
   paths or executables from the model are never used.
4. **Path policy:** resolve real paths (following junctions and symlinks); stay inside allowed
   roots; block system and Program Files folders, and network paths unless the user adds them.
5. **Process launching:** fixed binary plus an argument array. Never `shell: true`, `exec`,
   `eval` or command strings built from text.
6. **Risk levels:** `confirm` skills (closing apps, anything destructive later) ask in the pill.
7. **Local action log:** stays on the computer; feeds "Recent" on Home.

## 5. Spikes before building (phase 4 and 8)

- Query the Windows Search index from Node: speed and reliability.
- App index: Start Menu shortcuts plus `Get-StartApps`, refresh speed.
- FFI library for volume, media keys and windows.

## 6. API keys

- Keys are entered by the user in the app (setup step 2 or Settings) and stored only with
  Electron `safeStorage`. Never in the repo, never in logs, never sent anywhere except the
  provider they belong to.
- For local development before the UI exists, a git-ignored `.env.local` may be used, read only by
  the dev build. Never commit it, never paste keys into chats, issues or pull requests.

## 7. Open decisions

1. One action per request for v1? Multi-step ("find my CV and email it") later, in its own ADR.
   Recommended: yes.
2. Which actions need confirmation? Proposed: closing apps. Opening does not.
3. Dependencies (each asked before install): `zod` for schemas; `koffi` for Windows API calls
   (volume, media keys, windows). Alternative to `koffi`: a small compiled helper we ship.
4. File search scope: user folders by default, other drives added in Settings?
5. Which providers first for brain, ears and (later) voice?
