# assets/fonts

The three brand typefaces, bundled locally (no web font requests). Keep each licence next to its font.

| Font | Use | File | Licence |
|---|---|---|---|
| Gidolinya Regular 1.0.3 | Headings, wordmark, card titles, numbers | `gidolinya-regular.otf` | SIL OFL 1.1, `gidolinya-ofl.txt` |
| Cabin (variable, weight 400 to 700, width 75 to 100) | Body, interface, uppercase labels | `cabin-variable.ttf` | SIL OFL 1.1, `cabin-ofl.txt` |

Monospace text (file paths) uses the system stack `"Cascadia Mono", Consolas, monospace`; no font
is bundled for it (ADR 0005).

Gidolinya is Regular only: never request or synthesise bold (see `docs/decisions/0003-brand-clarifications.md`).
