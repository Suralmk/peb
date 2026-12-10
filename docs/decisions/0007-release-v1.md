# 0007: How v1 is released

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Phase 9 needs a Windows installer, a licence, a signing plan, an update plan, and a way to get
the local Whisper files (about 160 MB) onto users' computers.

## Decision

- **Installer:** electron-builder (`electron-builder.yml`), NSIS, per user, x64. `pnpm dist`
  builds `release/Peb-Setup-<version>.exe`.
- **Licence:** MIT.
- **Signing:** the installer is unsigned until the owner gets a Windows code-signing certificate.
  The config is ready: electron-builder signs when `CSC_LINK` and `CSC_KEY_PASSWORD` are set in
  the environment. The certificate never goes into the repository.
- **Updates:** no auto-update in v1. Settings → "Check for updates" opens the releases page.
  Revisit with electron-updater once releases are signed (unsigned auto-updates are a risk).
- **Whisper files:** not in the installer. When the user chooses local Whisper, Peb offers to
  download whisper.cpp's server (release b5907) and the `ggml-base.en` model from their official
  sources into its own data folder. It says the size first, checks each file's SHA-256 against a
  value fixed in the code, and discards anything that doesn't match.

## Consequences

- Windows SmartScreen warns on the unsigned installer ("Windows protected your PC"); the README
  says so plainly.
- The installer stays small, and cloud-ears users never download Whisper.
- Updating whisper.cpp means changing the pinned URLs and checksums in one file.
