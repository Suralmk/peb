# Phase 4: Skill Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A main-process skill engine with five first skills, a phrase matcher for typed requests, orb feedback and a local activity log.

**Architecture:** `src/skills/` holds the schema builder, skill type, registry, engine, matcher and one file per skill. `src/main/capabilities/` holds the only OS-touching code (apps, folders, editors, links), injected through `ctx`. The app bridge gains `ask`, `activity` and dev-only `runSkill`.

**Spec:** `docs/superpowers/specs/2026-12-09-phase-4-skills-design.md`

## Global Constraints

- No new dependencies. No `shell: true`, `exec`, `eval` or command strings built from text; `execFile` with fixed binaries and argument arrays only.
- Parameters validated before `run`; invalid input rejected with a plain first-person message.
- Skills only in the main process; renderers reach them through the bridge.
- Result messages short, plain, first person, no error codes.

## Review Focus

1. Request text containing quotes, `&`, `|`, `%VAR%`, newlines → never reaches a shell (execFile args only; search query escaped).
2. Folder name resolving through a junction or `..` outside allowed roots → refused.
3. `javascript:`, `file:`, `ms-settings:` links → refused.
4. App index fails (PowerShell missing/slow) → "I couldn't list your apps" and the rest keeps working.
5. A disabled skill group → refused even through the dev `runSkill`.

---

### Task 1: Schema builder and skill contract
Files: `src/skills/schema.ts`, `src/skills/skill.ts`; tests `tests/unit/skill-schema.test.ts`.
- `str({min,max})`, `oneOf(values)`, `int({min,max})`, `optional(x)`, `params({...})` → `{ parse(v): Result<T>; jsonSchema(): object }`; unknown keys and inherited names rejected.
- `Skill<P>` = `{ name; group: SkillGroupId; description; examples; params; run(p, ctx): Promise<SkillResult> }`, `SkillResult = { ok: boolean; message: string }`.

### Task 2: Engine and registry
Files: `src/skills/engine.ts`, `src/skills/registry.ts`; test `tests/unit/skill-engine.test.ts` (unknown, disabled, invalid params, throw, success).

### Task 3: Capabilities
Files: `src/main/capabilities/{app-index,apps,folders,editors,links,match-name}.ts`; tests for name matching, app index parsing/filter/refresh, path policy (real temp dirs + junction), editor lookup, link checks.

### Task 4: Skills
Files: `src/skills/{open-app,open-folder,open-folder-in-editor,open-link,web-search}.ts`; one test file each with fake capabilities.

### Task 5: Phrase matcher
File: `src/skills/matcher.ts`; test `tests/unit/matcher.test.ts`.

### Task 6: Wiring, activity log, Home
Files: `src/main/activity.ts` (+ test, cap 50), `src/main/app-ipc.ts` (`ask`, `activity`, `runSkill` dev-only), bridge, `src/main/index.ts` (orb working/done), Home Recent + result line. Runtime check of each skill.

### Task 7: Docs and review
CLAUDE.md §11, architecture, src/skills README, final whole-branch review.
