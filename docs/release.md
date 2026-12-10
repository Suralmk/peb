# Releasing Peb

How to build the Windows installer. The decisions behind it are in
[ADR 0007](decisions/0007-release-v1.md).

## Build

1. Set the version in `package.json` (`"version"`), following semver.
2. Run the checks: `pnpm typecheck`, `pnpm lint`, `pnpm test`.
3. Build: `pnpm dist`. The installer is `release/Peb-Setup-<version>.exe` (git ignores
   `release/`).
4. Try it on a clean Windows user account: install, finish setup, say or type "open my
   downloads folder", then uninstall.
5. Create a GitHub release with the tag `v<version>` and attach the installer. Settings →
   "Check for updates" opens the releases page.

## What the installer holds

- The app (`out/`), the tray icon, koffi's Windows x64 native file (unpacked from the asar
  archive so it can load).
- `resources/licences/`: Peb's MIT licence and the SIL OFL licences of Cabin and Gidolinya.
- Not the Whisper files (about 160 MB). Peb offers to download them, pinned by version and
  SHA-256, when the user chooses local Whisper (`src/main/whisper-download.ts`). To move to a
  newer whisper.cpp release, change the URL, size and SHA-256 there, and check that
  `WHISPER_BIN_FILES` still lists every DLL the server loads.

## Signing

Installers are unsigned until there is a Windows code-signing certificate, so SmartScreen
warns on install ("Windows protected your PC" → More info → Run anyway).

With a certificate, set these in the environment of the build, never in the repository:

```
CSC_LINK=<path to the .pfx file, or its base64>
CSC_KEY_PASSWORD=<its password>
```

`pnpm dist` then signs the app and the installer. For Azure Trusted Signing, see
electron-builder's `win.azureSignOptions`.
