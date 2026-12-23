# docs/brand

Brand source of truth. `Peb-Brand-Essentials.html` defines the mascot, logo, colours,
typography, screen structure, glass components, motion and voice. Open it in a browser.
Read it before any UI, copy, icon or styling work.

## Changes to the brand file

- 2026-12-08: resolved four conflicts (see `docs/decisions/0003-brand-clarifications.md`).
  Page 11 and 13: one small-size rule for the mark (24 px mark, 32 px icon tile).
  Page 17: Gidolinya is Regular only, headlines add a hairline stroke.
  Page 18: Display sample set to 96/92 px and Heading 2 sample to 36/42 px, to match the spec.
- 2026-12-23: the main window's glow is animated in the orb's colours, and Ge'ez text uses Shiromeda
  Serif (see `docs/decisions/0011-streamed-speech-hasab.md`). The brand file itself is unchanged.

## screens/

The brand file's screenshots and orb states saved as separate images (original WebP bytes, not
re-encoded), so they can be opened directly: `onboarding-0..6-*.webp`, `app-*.webp`,
`desktop-idle.webp`, `desktop-listening.webp`, and `orb-idle|listening|working|done.webp`.
If the brand file changes, extract them again.
