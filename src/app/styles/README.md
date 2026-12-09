# src/app/styles

Design tokens taken from docs/brand/Peb-Brand-Essentials.html: colours, type scale,
spacing (4 px grid), radii, glass recipe, glow and motion timings. Components read tokens
from here; no raw colour values elsewhere.

- `tokens.css`: colours, glass, spacing, radii, type scale, motion.
- `fonts.css`: `@font-face` for Gidolinya and Cabin (ADR 0005).
- `base.css`: page defaults (Night background, Cabin body, Gidolinya headings with the stroke).
