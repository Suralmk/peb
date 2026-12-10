# Contributing to Peb

Outline only. This will be filled in once the skill engine exists (phase 4).

## Before you start

- Read [CLAUDE.md](CLAUDE.md) for working rules and safety rules.
- For any UI, copy or icon work, read [the brand essentials](docs/brand/Peb-Brand-Essentials.html).
- Open an issue first for anything large.

## How to add a skill

1. **Check it fits.** A skill does one clear thing using fixed APIs. It never runs a shell command
   built from what the user or the model said.
2. **Create one file** in `src/skills/`, named in kebab-case after the skill (for example
   `open-folder.ts`).
3. **Declare the contract**: name, description, example phrases, parameter schema, run function
   and result message. See "Skill contract" in CLAUDE.md.
4. **Validate every parameter** through the schema. Reject bad input with a plain message.
5. **Register it** in the skill registry.
6. **Write a test** in `tests/unit/` covering valid input, invalid input and the result message.
7. **Write the result message** in Peb's voice: short, plain, first person.
8. **Say what leaves the computer**, if anything, in the pull request description.
9. **Run type-check, lint and tests**, and paste the real results into the pull request. CI
   (`.github/workflows/ci.yml`) runs them again on Windows for every pull request.
10. **Open a pull request**: one skill per pull request.

## Pull request checklist (draft)

- [ ] One concern per pull request
- [ ] Tests added and passing
- [ ] Type-check and lint pass
- [ ] No new dependency without discussion
- [ ] No secrets committed
- [ ] UI follows the brand essentials
