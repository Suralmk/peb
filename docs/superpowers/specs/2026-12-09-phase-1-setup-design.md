# Phase 1: project setup (short design)

- **Date:** 2026-12-09
- **Build plan line:** an empty Electron window opens from one dev command, and type-check, lint
  and an example test all run and pass.

## Intent

Tooling only, so every later phase starts from a working, strict, tested base. No product
behaviour, no orb, no screens.

## Approaches

| Approach | Trade-off | |
|---|---|---|
| **electron-vite** | One config for main, preload and several renderers (orb + app), fast reload, widely used. Packaging is a separate tool, chosen in phase 9. | **Chosen** |
| Electron Forge + Vite plugin | Packaging built in, but its Vite plugin is less mature. | Rejected |
| Hand-wired Vite + tsc + electron | No extra tool, but more custom build code to maintain. | Rejected |

## Toolchain (approved by the owner)

- Node 24.23.0 (via nvm-windows), pnpm 12.28.0 pinned in `packageManager`.
- electron 45.6.2, electron-vite 6.0.0, vite 8.4.2, react + react-dom 19.3.1,
  @vitejs/plugin-react 6.3.1.
- typescript 6.0.3 (not 7: typescript-eslint supports `<6.1`).
- vitest 5.1.2, eslint 10.16.0 + @eslint/js + typescript-eslint 8.75.0 + globals, prettier 3.10.2.
- @types/node 24, @types/react, @types/react-dom.
- Only `electron` and `esbuild` may run install scripts.

## What gets built

- `package.json` scripts: `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm format`,
  `pnpm test`.
- `electron.vite.config.ts`: main `src/main/index.ts`, preload `src/preload/index.ts`, renderer
  root `src/app/` (orb renderer is added in phase 2).
- Two strict tsconfigs: node side (main, preload, shared, skills, providers, memory) and web side
  (app, orb). `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`.
- Main process opens one empty app window: context isolation on, node integration off, sandbox on,
  strict CSP, Night background so there is no white flash. Preload exposes nothing yet.
- `src/app/styles/`: design tokens from the brand essentials (colours, spacing, radii, type scale)
  as CSS custom properties, and `@font-face` for Gidolinya and Cabin (ADR 0005).
- ESLint flat config: typescript-eslint type-checked rules, "no default exports" (config files
  exempt), no `any`. Prettier for formatting.
- One example unit test in `tests/unit/`.
- Docs: CLAUDE.md, README and architecture updated for ADR 0004 and 0005 and the real commands.

## Calls made by Claude (check these)

- Font file renamed to `assets/fonts/cabin-variable.ttf`; Cabin OFL text added as
  `assets/fonts/cabin-ofl.txt` (downloaded from the official Google Fonts repository).
- Monospace text uses the system `"Cascadia Mono", Consolas, monospace` stack.

## Non-goals

Orb window, tray, startup, screens, packaging, any skill or provider code.
