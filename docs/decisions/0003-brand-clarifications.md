# 0003: Brand essentials clarifications (v1.0)

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

Reading `docs/brand/Peb-Brand-Essentials.html` turned up four places where the written rule and
the page's own rendering or another page disagreed.

## Decisions

1. **Heading weight.** Gidolinya ships one file, Regular 400. The brand file declares it for
   weights 400 to 700, so browsers never fake a bold: the heavier look in the brand file comes only
   from a hairline text stroke of `0.022em` in `currentColor` on headlines, card titles and the
   wordmark. Rule: always use Gidolinya at 400, add the `0.022em` stroke to headings, and never
   request or synthesise bold (set `font-synthesis: none`). Page 17 text updated.
2. **Small logo and icon sizes.** One rule, measured on the mark: when the mark renders at
   24 px or smaller, drop the ribbon and enlarge the face. On the app icon the mark is about three
   quarters of the tile, so this means tiles of 32 px and below. Matches the icons already shown on
   page 13 (48 px keeps the ribbon, 32/24/16 do not). Pages 11 and 13 text updated; "ring" renamed
   to "ribbon".
3. **Display size.** The listed spec wins: Display is 96 px with a 92 px line height. The sample
   on page 18 was 80 px and is now 96 px.
4. **Heading 2 size** (found while checking 3). The listed spec wins: 36 px with a 42 px line
   height. The sample was 34 px and is now 36 px.

## Consequences

- Design tokens in `src/app/styles/` use these values.
- The brand file keeps its version label (1.0). A backup of the original was taken before editing;
  the changes are listed in `docs/brand/README.md`.
