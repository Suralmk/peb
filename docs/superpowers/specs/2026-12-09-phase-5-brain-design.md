# Phase 5: Brain (LLM tool calling) — design

Approved by the user on 2026-12-09.

## Intent

A typed sentence on Home that the phrase matcher can't handle still leads to the right skill. The
brain (an LLM) may only choose one enabled, registered skill and give its parameters; everything
it says is untrusted and goes through the same engine checks as the matcher.

**Done when** (build plan): a typed sentence in Home leads to the right skill with valid
parameters, an answer that is not a registered skill is refused, and the key never appears in
plain text on disk or in logs.

## Decisions

- **Four providers**, the ones setup offers: OpenAI, Anthropic, Google Gemini (cloud, user's own
  key) and Ollama (local). Each is one small file in `src/providers/llm/` that calls the
  provider's HTTP API with Node's built-in `fetch`. No SDKs, no new dependencies (approved: "no
  new packages").
- **What is sent:** only the user's sentence, a fixed instruction, and the enabled skills as tools
  (name, description with example phrases, parameter schema). No name, folder paths, memory or
  history. Skill results are never sent back (one action per request).
- **Order:** the brain is used when it is set up (a key is saved for the chosen cloud provider, or
  the choice is Ollama). The phrase matcher is used when no brain is set up, when the provider
  can't be reached, or when it fails (bad key, busy, model missing); only if the matcher also
  can't help does the user see the brain's problem in plain words.
- **One fixed model per provider** (from the providers' docs, December 2026): OpenAI
  `gpt-6-luna` (Responses API), Anthropic `claude-opus-5-5` at `effort: "low"` (Anthropic's
  default model), Gemini `gemini-3.6-flash` (`generateContent`), Ollama `qwen3`. A model picker
  can come later.
- **Tool choice is "auto"** with parallel calls off, so a request no skill fits gets a text reply,
  which Peb answers with "I can't do that yet." More than one call is refused.
- **Skill names** go out as snake_case (`open_app`) and are mapped back only through the list that
  was offered; an unknown name reaches the engine as-is and is refused there.
- **Safety:** 15 s timeout. The key is read from the encrypted key store per request and only
  placed in the request header (never in a URL). Error messages and logs carry the HTTP status
  only, never response bodies (some providers echo part of the key) or headers.
- **Orb:** working while the brain thinks and the skill runs; idle if nothing runs.

## Left to the builder

Exact plain-language messages, module boundaries, request bodies within each provider's documented
shape.
