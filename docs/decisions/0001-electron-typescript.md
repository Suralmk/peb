# 0001: Electron + TypeScript, React + Vite for the app window

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

Peb needs a transparent, frameless, always-on-top orb window, a tray icon, start with Windows,
access to the file system and OS, and a rich settings UI. Windows comes first; macOS and Linux
later. It is open source, so the stack should be familiar to many contributors.

## Decision

Build Peb with Electron and TypeScript (strict mode). Use React with Vite for the main app window.

## Consequences

- One language across main process, preload, renderers and skills.
- Cross-platform later without a rewrite; transparent and always-on-top windows are supported.
- Larger install size and memory use than a native app. Accepted for speed of development and
  contributor reach.
- Electron security settings must be kept strict: context isolation on, node integration off,
  a small preload API.
