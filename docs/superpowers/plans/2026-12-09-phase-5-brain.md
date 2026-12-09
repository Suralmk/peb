# Phase 5 Brain Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** typed requests go to the chosen LLM, which picks one enabled skill; the matcher is the fallback.

**Spec:** docs/superpowers/specs/2026-12-09-phase-5-brain-design.md

## Global Constraints

- No new dependencies; `fetch` only. pnpm only. Named exports, kebab-case files, strict TS.
- Key only in headers; logs and messages carry status codes only.
- Brain output never bypasses `runSkill` (registered, enabled, schema-checked).

## Review Focus

1. Provider returns a tool name that was not offered (or a disabled skill) → refused by the engine.
2. Arguments that are not JSON / not an object → refused with plain words, nothing runs.
3. Provider error body containing the key → key absent from logs and messages.
4. Provider unreachable / timeout → matcher fallback still works offline.
5. Text reply or several calls → "I can't do that yet."-style answer, nothing runs.

### Task 1: Provider layer (`src/providers/llm/`)
- `types.ts`: `ToolSpec {name, description, parameters}`, `BrainReply` = `{kind:"call", name, args: unknown}` | `{kind:"text"}` | `{kind:"many"}` | `{kind:"error", error: "auth"|"busy"|"missing-model"|"unreachable"|"failed"}`, `LlmProvider = (o: {text, tools, key, fetch, signal}) => Promise<BrainReply>`.
- `http.ts`: `postJson` → status-only errors; network/abort → unreachable.
- `openai.ts`, `anthropic.ts`, `gemini.ts`, `ollama.ts`: request body + reply parsing.
- Tests (`tests/unit/llm-providers.test.ts`) with a fake fetch: request shape per provider (URL, header with key, tools, no key in URL), call parsing, text reply, several calls, bad JSON args, 401/429/404/500, network error, key not in logs/messages.

### Task 2: Brain + assistant (`src/main/brain.ts`, `src/main/assistant.ts`)
- `createBrain({provider(), keyFor, enabledSkills(), fetch})` → `choose(text)`: builds tools from enabled skills, maps names back, 15 s timeout; `{kind:"not-set-up"}` when a cloud provider has no key.
- `createAssistant({brain, folderNames, run, setOrb})` → `ask(text)`: brain → run; fallback to matcher; plain messages. app-ipc `ask` delegates to it.
- Tests: brain (tools only from enabled skills, name mapping, not-set-up) and assistant (brain call runs, unknown skill refused via real engine, text reply, fallback on unreachable/not-set-up, brain error shown when matcher can't help, orb states).

### Task 3: Wiring, runtime check, docs
- `src/main/index.ts` wires real fetch, key store, settings. Runtime check with Ollama or the user's key. CLAUDE.md §11, architecture, README, providers README.
