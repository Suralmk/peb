<p align="center">
  <img src="docs/readme/peb-banner-hero.png" alt="Peb: a voice assistant that lives on your desktop" width="100%">
</p>

<p align="center">
  <b>Say "Hey Peb". It opens it, finds it or does it.</b><br>
  An open-source, voice-first desktop assistant. Windows first, macOS and Linux later.
</p>

<p align="center">
  <a href="#status">Status</a> ·
  <a href="#what-peb-does">What Peb does</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

---

## Status

**Early build.** Phases 1 to 8 are done, apart from the "Hey Peb" wake word. Press the shortcut
(`Ctrl + Alt + Space` by default, changeable in Settings) and speak, or type on Home, in your own
words. Peb can:

- open apps, folders, a folder in VS Code or Cursor, links and web searches;
- find files in your folders;
- set the volume, mute, lock the computer;
- play, pause and skip music, and arrange windows;
- set timers and reminders;
- start a work mode (a saved set of apps and folders, set up in Memory);
- remember things about you ("Remember that my sister is Sara") and use them in its answers.

Requests go to the AI brain you chose (OpenAI, Anthropic or Gemini with your own key, or Ollama on
this computer); without one, Peb still understands simple phrases like "open Downloads". Speech is
turned into words by Whisper on your computer, or by Deepgram or Hasab with your own key (live,
while you speak; Hasab also hears Amharic, Afaan Oromo and Tigrinya). Peb answers out loud if you pick a voice (Deepgram, ElevenLabs, MiniMax, Hasab, or Piper on your
computer), and chats back when you ask something that isn't a task: it keeps the conversation,
knows your name and what you told it, and after a spoken answer it keeps listening for your next
sentence. Peb learns: a sentence the brain got right twice becomes a shortcut that skips the brain. Next: the wake word. Follow along in [docs/build-plan.md](docs/build-plan.md).

The screenshots below are the approved designs from the
[brand essentials](docs/brand/Peb-Brand-Essentials.html), not a running app yet.

## What Peb does

Peb lives as a small glowing orb at the bottom center of your screen, just above the taskbar.
Say "Hey Peb" and tell it what you need.

| Open                                                          | Find                                                         | Control                                                | Remember                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------ | -------------------------------------------------- |
| Apps, folders and projects. _"Open my portfolio in VS Code."_ | Files and links. _"Find my CV." "Search YouTube for lo-fi."_ | System and media. _"Volume to 30." "Pause the music."_ | Timers and reminders. _"Remind me in 20 minutes."_ |

When a task is done, Peb plays a short sound and, if you chose a voice, says what it did. Ask it
something that isn't a task and it answers in a sentence or two.

- **Your models.** Pick your own brain (LLM), ears (speech-to-text) and voice. Use a cloud
  provider with your own key, or a model on your computer.
- **Safe by design.** Peb only runs the skills it is given. The model picks a skill and its
  settings; it never runs arbitrary commands, and every setting is checked first.
- **Stays with you.** Your details live on your computer. Peb tells you plainly what leaves it.
- **One file per skill.** Anyone can add a skill with a pull request.

## Screenshots

<p align="center">
  <img src="docs/readme/peb-banner-desktop.png" alt="Peb listening on the desktop, just above the taskbar" width="100%">
</p>

<p align="center">
  <img src="docs/readme/peb-banner-setup.png" alt="Setup: a welcome, five short steps, and done" width="100%">
</p>

<p align="center">
  <img src="docs/readme/peb-banner-app.png" alt="The app: Home, Skills, Memory and Settings" width="100%">
</p>

<details>
<summary><b>All screens, full size</b></summary>
<br>

**Setup**

| Welcome                                                              | 1 · About you                                                          | 2 · Brain and ears                                                          | 3 · Skills                                                          |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| <img src="docs/brand/screens/onboarding-0-welcome.webp" width="220"> | <img src="docs/brand/screens/onboarding-1-about-you.webp" width="220"> | <img src="docs/brand/screens/onboarding-2-brain-and-ears.webp" width="220"> | <img src="docs/brand/screens/onboarding-3-skills.webp" width="220"> |

| 4 · Look and feel                                                          | 5 · Permissions                                                          | Done                                                              |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| <img src="docs/brand/screens/onboarding-4-look-and-feel.webp" width="220"> | <img src="docs/brand/screens/onboarding-5-permissions.webp" width="220"> | <img src="docs/brand/screens/onboarding-6-done.webp" width="220"> |

**The app**

| Home                                                     | Skills                                                     | Memory                                                     | Settings                                                     |
| -------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------ |
| <img src="docs/brand/screens/app-home.webp" width="220"> | <img src="docs/brand/screens/app-skills.webp" width="220"> | <img src="docs/brand/screens/app-memory.webp" width="220"> | <img src="docs/brand/screens/app-settings.webp" width="220"> |

**On the desktop**

| Waiting                                                      | Listening                                                         |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| <img src="docs/brand/screens/desktop-idle.webp" width="440"> | <img src="docs/brand/screens/desktop-listening.webp" width="440"> |

**The orb**

| Idle                                                     | Listening                                                     | Working                                                     | Done                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------- |
| <img src="docs/brand/screens/orb-idle.webp" width="160"> | <img src="docs/brand/screens/orb-listening.webp" width="160"> | <img src="docs/brand/screens/orb-working.webp" width="160"> | <img src="docs/brand/screens/orb-done.webp" width="160"> |

</details>

## How it works

1. You press the shortcut and speak (the "Hey Peb" wake word is coming), or type in the app.
2. The **ears** turn your voice into words.
3. The **brain** picks one registered skill and its settings. Nothing else is allowed.
4. Peb checks every setting, runs the skill, plays the done sound and, with a voice, says what it
   did. If no skill fits, the brain answers in a short sentence instead.

Built with Electron and TypeScript, React and Vite for the app window, and pnpm. Voice runs
directly on your computer (no media server): local speech-to-text with whisper.cpp (see
[models/README.md](models/README.md) for the files to download), and the wake word will be
detected locally with openWakeWord.

To run it from source (Node 24, pnpm):

```
pnpm install
pnpm dev
```

More in [docs/architecture.md](docs/architecture.md) and the [decisions](docs/decisions/).

## Contributing

Peb is built to be extended: each skill is one small file. Read [CONTRIBUTING.md](CONTRIBUTING.md)
to get started, and the [brand essentials](docs/brand/Peb-Brand-Essentials.html) before any UI work.

## Install

Download `Peb-Setup-<version>.exe` from the
[releases page](https://github.com/Suralmk/peb/releases) and run it. The installer isn’t signed
yet, so Windows may say "Windows protected your PC": choose More info, then Run anyway. Building
it yourself: see [docs/release.md](docs/release.md).

## Licence

MIT. See [LICENSE](LICENSE). The Cabin and Gidolinya fonts are under the SIL Open Font Licence
(`assets/fonts/`).
