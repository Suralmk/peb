# 0006: Answers to the four screen open questions

- **Status:** Accepted
- **Date:** 2026-12-09
- **Resolves:** CLAUDE.md section 7, "Open questions"

## Context

The brand screenshots and the brand essentials disagreed in four places. The owner answered each.

## Decisions

1. **Logo top left:** the white version of the logo from the brand file's "Four lockups, one
   family" page, not the glowing orb. Lockup: **Horizontal** (mark + wordmark), which the brand
   file lists for headers and wide spaces, in **Peb White** (default on dark). This keeps one Peb
   on screen: the orb below it is the only mascot.
2. **Setup step 3 (Skills):** one column, the same toggle list as the Skills tab, for consistency.
   The two-column grid in the screenshot is not followed.
3. **Desktop idle:** eyes closed, shown as two short horizontal dashes, dim, ribbons drifting
   slowly, exactly as `docs/brand/screens/orb-idle.webp` and the expressions page. The desktop
   screenshot with open eyes is not followed.
4. **Settings vs setup:** Settings gets the Glow choice (Soft, Normal, Bright), and both use the
   same position wording ("Bottom left", "Bottom center", "Bottom right").

## Consequences

- Phase 2 builds the idle orb with closed eyes.
- Phase 3 builds the top bar with the white Horizontal lockup, setup step 3 as one column, and a
  Glow row in Settings.
