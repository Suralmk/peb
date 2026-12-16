# 0009: Personal answers, longer conversations and an orb that stays awake (v0.3.0, part 1)

- **Status:** Accepted
- **Date:** 2026-12-16
- **Supersedes:** part of [0008](0008-spoken-answers-and-chat.md) (the conversation in memory
  only, three exchanges) and the listening pill's waveform in CLAUDE.md §7.

## Context

After v0.2.0, users found Peb impersonal (it didn't use what it knew about them), forgetful (only
the last three exchanges went to the brain, and the conversation was gone when Peb quit), and
sleepy: after one spoken answer the orb went straight back to idle (eyes closed), even while Peb
was still saying its reply, and the next sentence needed the shortcut again.

## Decision

1. **Personal context.** With each request the brain gets a short "About the user" section
   (`src/memory/context.ts`): the date and time on this computer, the user's name, an "About" line
   they write in Memory, the things they asked Peb to remember, and the names (never the paths) of
   their saved folders and work modes. Everything in it is shown and editable in Memory.
   - New skill `remember` (group "Remember things"): "Remember that my sister is Sara" saves a
     note (at most 50, 200 characters each) in `memory.json`. Memory lists them under "Things you
     told me", each with a remove button.
   - Safety rule 5: the provider note in setup and Settings now says "what I know about you" is
     sent with what you ask, and the Memory screen's help line names the brain it goes to. With
     Ollama nothing leaves the computer, and the Memory screen still says so.
2. **Longer conversations.** The conversation is kept on this computer (`conversation.json`, the
   last 100 exchanges) and the last 12 exchanges go to the brain, so a chat carries on across
   requests and restarts. "Forget everything" clears it too. With every skill switched off Peb
   still talks; it just offers the brain no tools.
3. **The orb stays awake.**
   - A fifth orb state, `speaking`: Peb is saying an answer that isn't a finished task (a reply or
     a refusal). Eyes stay open, as when working; the brand's four still images are unchanged.
     A task done still speaks under the check. The orb goes idle 2 s after Peb finishes.
   - **Follow-up listening** (Settings → Listening → "Keep listening", on by default): after Peb
     answers a spoken request and has finished speaking (plus 0.7 s, so it doesn't hear itself),
     it listens again. Silence (5 s), nothing caught, or a goodbye ("that's all", "no thanks",
     "bye") ends it quietly. At most 10 follow-ups in a row, in case a noisy room keeps it going.
     It never starts while the main window is open or a full-screen app is in front, so the
     microphone never opens while the orb can't be seen.
4. **Orb motion.**
   - The listening pill has no waveform any more, only the words (the user asked for it to go;
     the orb growing and opening its eyes already says Peb is listening). This departs from the
     brand essentials' desktop listening screenshot.
   - Working spins the ribbons faster (the extra turn takes 2.6 s instead of 4 s).
   - While Peb speaks, its ribbons move with its voice: the orb window measures the loudness of
     what it plays each frame (`src/orb/voice-wave.ts`) and each ribbon swells and settles a
     moment after the one before, like a wave; the tilted ellipse rises and falls a little with it.
     Same artwork and colours. Reduced motion: none of this, only the eyes change.

## Consequences

- More leaves the computer with a cloud brain: the user's name, About line, notes, and folder and
  mode names, on every request. The disclosure says so before it happens, and all of it can be
  removed in Memory.
- Requests are a little larger (twelve exchanges and the context). Still no new dependencies.
- The microphone can open without a key press, but only right after Peb answered a spoken request,
  with the orb on screen in its listening state. "Keep listening" turns it off.
- The tray's developer menu has five states.
