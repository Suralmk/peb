# Build plan

Nine phases, in order. Each phase ends with a "done when" line that must be checked before moving on.

## Phase 1: Project setup

Tooling only: package.json, TypeScript strict config, Electron + Vite + React wiring, lint,
formatter, test runner, type-check script, fonts and design tokens in place.
Dependencies are proposed and approved before install.

**Done when:** an empty Electron window opens from one dev command, and type-check, lint and an
example test all run and pass.

## Phase 2: Shell (orb, tray, startup)

The orb window (transparent, frameless, always on top, bottom center above the taskbar) with its
four visual states, the tray icon and menu, start with Windows, single instance, and the preload bridge.

**Done when:** Peb starts with Windows, the orb sits above the taskbar and can be switched between
idle, listening, working and done by hand, and the tray can open the main window and quit.
Start with Windows applies only to packaged builds, so its end-to-end check happens with the phase 9
installer; phase 2 covers it with a unit test.

## Phase 3: Screens

The main window: welcome, the five setup steps, then Home, Skills, Memory and Settings, built from
the shared glass components and tokens. No real behaviour behind them yet.

**Done when:** every screen exists, follows the brand essentials ten-point check, and setup
progress is saved so it does not repeat.

## Phase 4: Skill engine and first skills

The skill contract, the registry, parameter validation, on/off per skill, and the first skills
(open app, open folder, open folder in VS Code, open link, web search).

**Done when:** each first skill runs from a typed test call with validated parameters, rejects
invalid parameters with a plain message, and has passing unit tests.

## Phase 5: Brain (LLM tool calling)

The LLM provider interface, at least one cloud provider and one local provider, enabled skills
offered as tools, API keys stored with safeStorage.

**Done when:** a typed sentence in Home leads to the right skill with valid parameters, an answer
that is not a registered skill is refused, and the key never appears in plain text on disk or in logs.

## Phase 6: Voice (wake word, STT, done sound)

Wake word "Hey Peb", the speech-to-text provider interface with cloud and local options, the
listening pill on the orb, and the done sound.

**Done when:** saying "Hey Peb, open my downloads folder" opens it, the orb moves through
listening, working and done, and the done sound plays.

## Phase 7: Memory

Profile, named folders and learned habits stored locally, used by skills, and shown in the Memory
tab with edit and forget.

**Done when:** "open my portfolio" resolves a named folder from memory, and the user can see, edit
and forget every stored item from the Memory tab.

## Phase 8: Remaining skills

Find files, system controls (volume and similar), media and windows, timers and reminders, and work
modes (one phrase opens a saved set of apps).

**Done when:** every skill listed in the README works by voice and by typing, each with passing
tests and a plain result message.

## Phase 9: Release

Packaging and signing for Windows, app icon set, installer, auto-update decision, licence chosen,
README and CONTRIBUTING completed.

**Done when:** a signed Windows installer installs and starts Peb on a clean machine, and the
repository is ready for public contributions.
