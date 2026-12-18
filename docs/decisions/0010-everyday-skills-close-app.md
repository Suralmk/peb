# 0010: Everyday skills, and closing apps without a confirmation (v0.3.1)

- **Status:** Accepted
- **Date:** 2026-12-18
- **Supersedes:** the "Close an app" row of `docs/agent-design.md` §3 (`taskkill /IM`, risk
  `confirm`).

## Context

People asked Peb to close apps ("Close Telegram") and nothing happened: there was no skill for
it. The agent design planned `taskkill /IM <name>.exe` behind a confirmation, but the shared
confirmation step (roadmap "Groundwork first") isn't built yet, and a program name from the Start
menu index doesn't tell which windows are actually open.

## Decision

v0.3.1 is a small release: seven skills, no new dependencies.

1. **close-app** (group "Open apps"). Peb lists the windows the taskbar shows (user32 through
   koffi, `src/main/os/win32-windows.ts`), matches the spoken name against each app's program
   name, its title ("… - Google Chrome") and a few common names ("VS Code"), and posts `WM_CLOSE`
   to every window of that app: exactly what its ✕ button does. The app may still ask to save, and
   apps that live in the tray (Telegram, Discord) go to the tray. Peb never ends a process, so a
   confirmation isn't needed yet; force-quitting, if it ever comes, will ask first. Peb itself,
   the desktop, taskbar, Start and Search are never offered. Several matches → Peb asks which.
   After two seconds Peb says honestly if a window is still open ("It may be asking you
   something").
2. **switch-to-app** (group "Media and windows"): the same lookup; the front-most window of the
   app is restored if minimised and brought forward.
3. **date-time**, **battery-status** (kernel32 `GetSystemPowerStatus`), **open-settings** (a
   fixed table of `ms-settings:` pages, `src/main/capabilities/settings-pages.ts`), **screenshot**
   (Electron `desktopCapturer`, every screen saved as PNG in Pictures\Screenshots, the orb made
   see-through while it is taken) and **brightness** (WMI monitor classes through a fixed
   PowerShell script; the level reaches it only as a checked environment value, never inside the
   script). All in "System controls".
4. **Names Peb says.** The app's name Peb says, and lists under Recent, comes from the program
   or a title that contains it, never from a title that holds a chat, a song or a document.

## Consequences

- Built-in screens only for brightness; desktop monitors get a plain "I can only change the
  brightness of a built-in screen".
- Nothing new leaves the computer.
- The phrase matcher also knows "close X", "quit X", "switch to X", the time and date, the battery
  and "take a screenshot", so these work typed even without a brain.
