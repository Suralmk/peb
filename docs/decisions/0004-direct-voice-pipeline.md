# 0004: Direct voice pipeline, no LiveKit

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

Peb listens for "Hey Peb", hears one short request, and runs one skill. It has no spoken replies
yet. Real-time voice frameworks such as LiveKit are built for live calls between people and a
cloud agent: they need a media server (LiveKit Cloud or self-hosted) and a separate agent worker,
and every bit of microphone audio passes through that server.

## Decision

Build the voice pipeline directly inside Peb, with no LiveKit or other media server:

```
mic (AudioWorklet in the orb window)
  → wake word "Hey Peb" (openWakeWord, on device)
  → voice activity detection (on device, ends the sentence)
  → speech-to-text provider (src/providers/stt/):
       cloud: the provider's own streaming API with the user's key
       local: Whisper on this computer
  → brain → skill
```

- **Wake word: openWakeWord.** Free and open source; we train our own "Hey Peb" model. Picovoice
  Porcupine was rejected because each user would need a Picovoice key and its licence does not
  suit an open-source app.
- Audio before the wake word never leaves the computer. After it, only the request audio goes to
  the speech-to-text provider, and only when the user chose a cloud provider.

## Consequences

- Rule 4 (user data stays local) holds, and a fully local setup works offline.
- No server to ship, run or pay for.
- We own wake word, voice activity detection and end-of-speech timing ourselves (phase 6). Model
  runtime and audio dependencies are proposed and approved before install.
- If Peb later needs two-way spoken conversation, the providers' own streaming APIs cover it.
  Revisit LiveKit only if Peb needs multi-device or remote calls, in a new ADR.
