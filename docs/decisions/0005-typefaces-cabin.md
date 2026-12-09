# 0005: Typefaces: Gidolinya and Cabin

- **Status:** Accepted
- **Date:** 2026-12-09
- **Changes:** the typeface rule in the brand essentials and CLAUDE.md (Inter, JetBrains Mono)

## Context

The brand essentials set three typefaces: Gidolinya for headings, Inter for body and interface,
and JetBrains Mono uppercase for small labels. The owner chose to ship two bundled typefaces only.

## Decision

- **Gidolinya** Regular 400: headings, wordmark, card titles, numbers. Unchanged (ADR 0003 still
  applies: 400 only, `0.022em` stroke, never bold).
- **Cabin** (variable, width and weight axes): body, interface, and the small uppercase labels that
  used JetBrains Mono. Everywhere the screen rules say "Inter", read "Cabin" at the same weight
  and size.
- **File paths and other monospace text:** the system monospace stack
  `"Cascadia Mono", Consolas, monospace`. Both ship with Windows, so no third font is bundled.

## Consequences

- Fonts are bundled locally from `assets/fonts/`; no web font requests.
- Cabin is SIL OFL 1.1; its licence text sits next to the font file.
- Cabin's metrics differ from Inter's; sizes in the screen rules are a starting point and are
  checked against the brand screenshots in phase 3.
- macOS and Linux (later) need their own monospace fallbacks.
