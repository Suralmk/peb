# Phase 1: Project Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One dev command opens an empty, secure, Night-coloured Electron window; type-check, lint and an example test all pass.

**Architecture:** electron-vite builds three targets: main (`src/main/index.ts`), preload (`src/preload/index.ts`) and one renderer rooted at `src/app/`. Pure, testable helpers (window options) live in `src/main/` and are unit-tested with Vitest. Design tokens and fonts are plain CSS in `src/app/styles/`.

**Tech Stack:** Node 24.23.0, pnpm 12.28.0, electron 45.6.2, electron-vite 6.0.0, vite 8.4.2, react/react-dom 19.3.1, @vitejs/plugin-react 6.3.1, typescript 6.0.3, vitest 5.1.2, eslint 10.16.0, @eslint/js 10, typescript-eslint 8.75.0, globals 17, prettier 3.10.2, @types/node 24, @types/react 19, @types/react-dom 19.

**Spec:** `docs/superpowers/specs/2026-12-09-phase-1-setup-design.md` (plus ADR 0004, 0005)

## Global Constraints

- pnpm only (`packageManager: "pnpm@12.28.0"`); never npm or yarn; no `package-lock.json`.
- Exact versions as listed above; nothing else installed. Only `electron` and `esbuild` may run install scripts.
- TypeScript strict, `noUncheckedIndexedAccess`, `noImplicitOverride`. No `any` without a comment.
- Named exports only; default exports allowed only in tool config files (`*.config.ts`, `eslint.config.js`).
- Files kebab-case. Renderer: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Colours (brand file): Peb Blue `#2660F0`, Night `#050816`, Paper `#F1F3F8`, White `#FFFFFF`, Sky `#5B8CFF`, Ice `#BFD3FF`, Mist `#E8EEFF`, Cyan `#22D3EE`, Deep `#0C2C96`, Navy `#0A1130`, Slate `#46506B`, Steel `#667090`, Haze `#9AABD6`, Line `#DDE2EE`, Success `#3FBF7A`, Error `#E5484D`, glow bright `#2F6BFF`, hairline on dark `#1C2A5E`.
- Glass: `linear-gradient(180deg, rgba(255,255,255,.09), rgba(255,255,255,.03)), rgba(8,14,40,.45)`, `backdrop-filter: blur(20px)`, `box-shadow: inset 0 1px 0 rgba(255,255,255,.14)`, `border: 1px solid rgba(160,190,255,.22)`.
- Spacing 4/8/12/16/24/28/32/48; radii pill (999px), card 18px, small card 14px; inputs 52px (46px in cards).
- Type: Display 96/92, H1 44/46, H2 36/42, H3 20/26, Gidolinya 400 + `-webkit-text-stroke: 0.022em currentColor`, `font-synthesis: none`. Body Cabin; mono `"Cascadia Mono", Consolas, monospace`.

## Review Focus

1. **Fresh clone install**: `pnpm install` on a clean checkout must download the Electron binary (install script allowed) — verified in Task 1 by `pnpm exec electron --version`.
2. **Renderer can reach Node**: a misconfigured window would expose `require`/`process` — pinned by the window-options unit test in Task 2.
3. **White flash on open**: the window must paint Night before content — pinned by `backgroundColor` assertion in Task 2.
4. **Navigation away / new windows**: renderer must not open external pages inside Electron — pinned by test of `isAllowedNavigation` in Task 2.
5. **Font file path with comma**: Cabin file must be renamed or CSS `url()` breaks — Task 3 verifies the built CSS resolves both fonts (build output contains both font files).

---

### Task 1: Toolchain, configs and example test

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml` (build-script allowlist if pnpm 12 requires it there), `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `vitest.config.ts`, `.nvmrc` (`24.23.0`)
- Test: `tests/unit/example.test.ts`

**Interfaces:**
- Produces scripts: `dev`, `build`, `typecheck` (`tsc -p tsconfig.node.json --noEmit && tsc -p tsconfig.web.json --noEmit`), `lint` (`eslint .`), `format` (`prettier --write .`), `test` (`vitest run`).
- tsconfig.node.json includes `src/main`, `src/preload`, `src/shared`, `src/skills`, `src/providers`, `src/memory`, `tests`, `*.config.ts`; tsconfig.web.json includes `src/app`, `src/orb` with `jsx: react-jsx`, `lib: DOM`.

- [ ] Step 1: `pnpm add -D` the exact versions listed in Tech Stack (react/react-dom as normal deps). Approve builds for `electron` and `esbuild` only.
- [ ] Step 2: Verify: `pnpm exec electron --version` → `v45.6.2`.
- [ ] Step 3: Write `tests/unit/example.test.ts`: `expect(1 + 1).toBe(2)` named `"toolchain runs"`.
- [ ] Step 4: `pnpm test` → 1 passed. ESLint config: `@eslint/js` recommended + `typescript-eslint` `strictTypeChecked` with project service; rule `no-restricted-syntax` banning `ExportDefaultDeclaration` (off for config files); ignores `out/`, `dist/`, `node_modules/`.
- [ ] Step 5: `pnpm typecheck && pnpm lint` → both exit 0.
- [ ] Step 6: Commit `chore: add toolchain, strict configs and example test`.

### Task 2: Main process window and preload

**Files:**
- Create: `electron.vite.config.ts`, `src/main/index.ts`, `src/main/window-options.ts`, `src/preload/index.ts`, `src/app/index.html`, `src/app/main.tsx`, `src/app/app.tsx`
- Test: `tests/unit/window-options.test.ts`

**Interfaces:**
- `createAppWindowOptions(preloadPath: string): BrowserWindowConstructorOptions` in `src/main/window-options.ts`.
- `isAllowedNavigation(url: string, devServerUrl: string | undefined): boolean` in same file.

- [ ] Step 1: Failing tests: options have `webPreferences.contextIsolation === true`, `nodeIntegration === false`, `sandbox === true`, `preload === preloadPath`; `backgroundColor === "#050816"`; `width === 1280`; `show === false`. `isAllowedNavigation("https://example.com", undefined) === false`; `isAllowedNavigation("http://localhost:5173/x", "http://localhost:5173") === true`; `isAllowedNavigation("http://localhost:5174/", "http://localhost:5173") === false`.
- [ ] Step 2: `pnpm test` → FAIL (module missing).
- [ ] Step 3: Implement both functions (origin comparison via `new URL`, invalid URLs → false).
- [ ] Step 4: `pnpm test` → PASS.
- [ ] Step 5: `src/main/index.ts`: single window from those options, `ready-to-show` → `show()`, `will-navigate` blocked unless allowed, `setWindowOpenHandler` → `deny`, load `ELECTRON_RENDERER_URL` in dev else built `index.html`. Preload is an empty bridge (`contextBridge.exposeInMainWorld("peb", {})`). `index.html` has CSP `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:`. `App` renders an empty `<main>`.
- [ ] Step 6: `pnpm build` exits 0; `pnpm dev` opens a Night window with no console errors (manual check).
- [ ] Step 7: `pnpm typecheck && pnpm lint && pnpm test` → all pass. Commit `feat: open empty secure app window`.

### Task 3: Fonts and design tokens

**Files:**
- Rename: `assets/fonts/Cabin-VariableFont_wdth,wght.ttf` → `assets/fonts/cabin-variable.ttf`
- Create: `assets/fonts/cabin-ofl.txt` (from `https://github.com/google/fonts/blob/main/ofl/cabin/OFL.txt`), `src/app/styles/tokens.css`, `src/app/styles/fonts.css`, `src/app/styles/base.css`
- Modify: `src/app/main.tsx` (import the three CSS files), `assets/fonts/README.md`

**Interfaces:**
- CSS custom properties named `--color-<name>` (kebab names from Global Constraints, e.g. `--color-peb-blue`), `--space-1..8` (4…48), `--radius-pill|card|card-sm`, `--font-heading|body|mono`, `--size-display|h1|h2|h3` with matching `--leading-*`, `--glass-bg|border|shadow|blur`.

- [ ] Step 1: Rename font, add licence, write `fonts.css` (`@font-face` Gidolinya 400 only; Cabin `font-weight: 400 700`, `font-stretch: 75% 100%`), `tokens.css`, `base.css` (body Night background, Cabin, Ice text, `font-synthesis: none`, `h1,h2,h3` Gidolinya 400 with text stroke).
- [ ] Step 2: `pnpm build` → `out/renderer/assets` contains both font files.
- [ ] Step 3: `pnpm typecheck && pnpm lint && pnpm test` → pass. Commit `feat: add design tokens and bundled fonts`.

### Task 4: Docs

**Files:** Modify `CLAUDE.md` (fonts per ADR 0005, `assets/fonts` row, current status → Phase 1 done, commands), `README.md` (dev commands if a section exists), `docs/architecture.md` (voice pipeline per ADR 0004), `src/app/styles/README.md`.

- [ ] Step 1: Edit docs; every "Inter" → "Cabin", "JetBrains Mono" → per ADR 0005.
- [ ] Step 2: Commit `docs: record phase 1 setup, voice pipeline and typefaces` (includes ADR 0004, 0005, spec, plan).
