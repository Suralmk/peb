# src/orb

The orb window UI: plain TypeScript and CSS (no React; the window is always running).

- `index.html`: the layered orb (glow, three ribbons, core, eyes, check).
- `orb-art.css`: artwork and motion for the states, selected by `data-state` on `.orb`
  (`idle`, `listening`, `working`, `speaking`, `done`; the main window also uses `awake`, eyes
  open), plus `data-size`, `data-glow` and `data-idle` from Settings, and `--voice-a/b/c` while
  Peb speaks. Shared with the main window.
- `speech.ts` and `voice-wave.ts`: play Peb's voice and turn its loudness, frame by frame, into
  the three ribbon levels, so the ribbons move like a wave while it speaks (ADR 0009).
- `orb.css`: the desktop page: places the artwork at the bottom centre and fades it out with
  `data-visible`.
- `main.ts`: listens to the orb bridge for state, look and visibility; the core is the only part that
  takes the mouse (everything else is click-through), and clicking it opens the main window.

Only the orb animates (breathe, ribbon drift, blink), and it stays still when the system asks for
reduced motion. The listening pill shows the words only (no waveform since v0.3.0).
