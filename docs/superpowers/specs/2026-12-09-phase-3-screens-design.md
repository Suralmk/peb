# Phase 3: screens — design

- **Date:** 2026-12-09
- **Build plan line:** every screen exists, follows the brand essentials ten-point check, and setup
  progress is saved so it does not repeat.
- **Reads with:** CLAUDE.md §5–§7, ADR 0003, 0005, 0006, `docs/brand/screens/onboarding-*.webp`,
  `app-*.webp`.

## Intent

Give Peb its main window: a first-run setup that collects the few things Peb needs, and four tabs
to see and change them. Everything the screens collect is saved locally and survives restarts.
Behaviour that needs later phases (brain, ears, skills, memory learning) is not faked: the
screens say plainly what is not ready yet.

## Owner decisions

- While the main window is open (shown and not minimised), the **desktop orb fades out**, so there
  is only ever one Peb on screen. It comes back when the window closes or is minimised.
- Setup step 3 is one column (ADR 0006). Settings has Glow, and both say "Bottom left / Bottom
  center / Bottom right" (ADR 0006). Logo top left: Horizontal lockup in Peb White (ADR 0006).
- No new dependencies: saved data is checked by small hand-written validators.

## Claude's calls (owner may correct)

- Default shortcut **Ctrl + Alt + Space** (Alt + Space is taken by Windows and PowerToys Run).
  Saved only; the global shortcut is registered in a later phase.
- Status top right reads **"Not listening yet"** (dim dot) until phase 6 adds the wake word.
- Microphone "Allow" opens Windows' microphone privacy page (`ms-settings:privacy-microphone`,
  a fixed URL).
- "on this laptop" becomes "on this computer".
- Provider lists: Brain — OpenAI, Anthropic, Google Gemini, Ollama (on this computer). Ears —
  Whisper (on this computer), OpenAI, Deepgram. Voice — Off (coming later), disabled.
- "Check for updates" is left out until phase 9 decides updates; About shows the version only.
- Orb look settings (position, size, glow, when idle) and Start with Windows **take effect now**,
  because the orb and login item already exist. Everything else is saved only.

## Flow

- First start (setup not complete): the main window opens by itself on Welcome.
- Welcome → 1 About you → 2 Brain and ears → 3 Skills → 4 Look and feel → 5 Permissions → Done.
  The current step and every answer are saved as you go; closing mid-way reopens on that step.
  Step 1 has "Skip for now" (to step 2); steps 2–5 have "Back".
- Done: "Start using Peb" marks setup complete and closes the window ("This window will close and
  I'll wait at the bottom of your screen").
- After setup: the window opens on Home (tray, orb click, second launch). Tabs: Home, Skills,
  Memory, Settings. "Run setup again" in Settings restarts at Welcome with current answers kept.

## Screens (match the brand screenshots)

Shared skeleton: Night background with one bottom glow fixed to the window; top bar with the
logo left, step dots (setup) or `Not listening yet` (app) right, tabs centred in the app; one
centred column 520–640 px; orb on top, Gidolinya headline, one help line, content, one primary
button, at most one text link.

- **Welcome:** large orb, "Hey, I'm Peb.", help line, "Get started", note "Setup takes about a
  minute." Top right: "Open source" link (opens the GitHub repo in the browser).
- **1 About you** (medium orb): name input; code editor pills (VS Code, Cursor, JetBrains, None);
  folders as chips with remove `x` and "+ Add folder" (native folder picker; name = folder name,
  editable later in Memory). Continue / Skip for now.
- **2 Brain and ears** (small orb): one glass settings card: Brain (dropdown), API key (password
  input; hidden for Ollama), Ears (dropdown; key row reused when the ears provider needs one),
  Wake word (input, default "Hey Peb"), Done sound (Chime, Pop, Silent). Under the card, one plain
  line saying what leaves the computer for the chosen providers, e.g. "What you ask is sent to
  OpenAI to understand it. Your voice stays on this computer." Continue / Back.
- **3 Skills:** toggle list of the 8 skill groups with example phrases; all on.
- **4 Look and feel:** Position, Size (Small, Medium, Large), Glow (Soft, Normal, Bright), When
  idle (Stay visible, Fade, Hide), Shortcut.
- **5 Permissions:** Microphone (Allow), Start with Windows, Notifications, Learn from what I do.
  "Finish setup".
- **Done:** large orb, "You're all set.", help line, "Try saying" pills, "Start using Peb".
- **Home:** large orb, "Good morning/afternoon/evening, {name}" (no name: "Good evening"), help
  line, glass input with round send button, suggestion pills, "Recent" list. Sending a request
  shows a plain line under the input: "I can't do things yet. That's coming soon." Recent shows an
  empty state ("Nothing yet. What I do will show up here.") until skills exist.
- **Skills:** search input, toggle list, "Want a skill that isn't here?" card with "How to add a
  skill" link (CONTRIBUTING on GitHub).
- **Memory:** About you (Name, Code editor, Browser), Your folders (paths in the mono stack),
  Things I've learned (empty state), each row Edit / remove `x`; "Keep learning" switch card;
  "Forget everything" (destructive outline, confirmed in the app).
- **Settings:** Models, Listening, Orb (with Glow), General, About, "Run setup again" — same
  options and wording as setup.

## Data (main process only)

- `<userData>/settings.json` — choices (providers, wake word, sensitivity, done sound, skills
  map, orb position/size/glow/idle, start with Windows, notifications, learn, shortcut, setup
  `{ completed, step }`).
- `<userData>/memory.json` — profile (name, editor, browser), folders `[{ name, path }]`,
  learned items (empty for now). "Keep learning" in Memory is the same choice as "Learn from what
  I do" and is stored once, as `learn` in settings.
- API keys: `<userData>/keys/<provider>.bin`, encrypted with Electron `safeStorage`. The renderer
  can set or clear a key and ask whether one exists; it can never read one back. Never logged.
- Types, defaults and validators in `src/shared/settings.ts` and `src/shared/memory.ts`. Main
  validates every update from the window; invalid values are rejected, never fixed up. Missing or
  corrupt files load defaults. Writes are atomic (temp file + rename).
- Bridge `window.peb` (app window): get/update settings, get/update memory, forget everything,
  set/clear/has key, pick folder, open microphone settings, open external (fixed allowlist: the
  repo and CONTRIBUTING URLs), complete setup, close window, app version.

## Components (`src/app/components/`)

Glass card, settings row, toggle card, text input, select (glass trigger, Navy list), choice
pills, switch, chip, button (primary, outline, destructive outline, text link), top bar, tabs,
step dots, status, orb (same artwork as the desktop orb, three sizes: core 140 / 92 / 64 px),
logo (mark SVG from the brand file + "Peb" in Gidolinya).

## Testing

- Unit: settings and memory validators (good values, wrong types, unknown keys, out-of-range),
  store read/write/corrupt/atomic, setup step progression, greeting by hour, key store with
  injected `safeStorage` (never writes plain text), orb position/size bounds, desktop orb
  hide-while-app-open rule.
- Runtime: CDP screenshots of every screen compared side by side with the brand images; setup
  resume after restart; key file not readable as plain text; desktop orb fades when the window
  opens.

## Non-goals

Real skills, typed requests doing anything, wake word, learning, global shortcut, updates,
microphone capture.
