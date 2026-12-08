# 0002: Skills-only execution

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

Peb turns spoken requests into actions on the user's computer using a language model. Model output
can be wrong, or manipulated by text the model reads. Letting it produce shell commands or code
would put the user's computer at risk.

## Decision

The LLM may only choose one registered skill and give its parameters. It never produces or runs
arbitrary commands. Every parameter is validated against the skill's schema before the skill
runs. Skills use fixed, specific APIs and never build shell commands from text. Each skill is one
TypeScript file, added by pull request and reviewed.

## Consequences

- What Peb can do is exactly the list of registered, enabled skills. Users can see and switch them.
- New abilities need a new skill and a pull request, not a prompt change.
- Requests outside the skill list are declined with a plain message.
- Every skill needs tests for valid and invalid parameters.
