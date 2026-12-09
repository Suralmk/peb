# src/orb

The orb window UI: plain TypeScript and CSS (no React; the window is always running).

- `index.html`: the layered orb (glow, three ribbons, core, eyes, check).
- `orb.css`: artwork and motion for the four states, selected by `data-state` on `.orb`
  (`idle`, `listening`, `working`, `done`), and `data-visible` for the full-screen fade.
- `main.ts`: listens to `window.peb.orb` for state and visibility; the core is the only part that
  takes the mouse (everything else is click-through), and clicking it opens the main window.

Only the orb animates (breathe, ribbon drift, blink), and it stays still when the system asks for
reduced motion. The listening pill comes in phase 6.
