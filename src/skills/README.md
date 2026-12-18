# src/skills

One TypeScript file per skill, plus the registry (`registry.ts`) that lists them. Each skill is
made with `defineSkill` (`skill.ts`) and declares its name, group, description, example phrases,
parameter schema (`schema.ts`) and run function, and returns a short first-person result line.

Skills: `open-app`, `open-folder`, `open-folder-in-editor`, `open-link`, `web-search`,
`find-file`, `set-volume`, `change-volume`, `lock-computer`, `media-control`,
`window-control`, `set-timer`, `cancel-timers`, `start-work-mode`, `remember`, and since
v0.3.1 `close-app`, `switch-to-app`, `date-time`, `battery-status`, `open-settings`,
`screenshot` and `brightness`.

- `engine.ts` runs a request: registered skill, group switched on, parameters valid, then `run`.
- `matcher.ts` turns a few fixed phrases into requests when no brain is set up or reachable.
- `capabilities.ts` is the only way a skill touches the computer; the real ones live in
  `src/main/capabilities/` and use fixed programs and argument arrays, never a shell.

The LLM may only pick a registered skill and its parameters. See CONTRIBUTING.md.
