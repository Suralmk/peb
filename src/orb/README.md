# src/orb

The orb window UI: plain TypeScript and CSS (no React; the window is always running).

- `index.html`: the layered orb (glow, three ribbons, core, eyes, check).
- `orb-art.css`: artwork and motion for the four states, selected by `data-state` on `.orb`
  (`idle`, `listening`, `working`, `done`; the main window also uses `awake`, eyes open), plus
  `data-size`, `data-glow` and `data-idle` from Settings. Shared with the main window.
- `orb.css`: the desktop page: places the artwork at the bottom centre and fades it out with
  `data-visible`.
- `main.ts`: listens to the orb bridge for state, look and visibility; the core is the only part that
  takes the mouse (everything else is click-through), and clicking it opens the main window.

Only the orb animates (breathe, ribbon drift, blink), and it stays still when the system asks for
reduced motion. The listening pill comes in phase 6.
