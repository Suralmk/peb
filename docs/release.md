# Releasing Peb

How to build the Windows installer. The decisions behind it are in
[ADR 0007](decisions/0007-release-v1.md).

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request, on Windows:
type-check, lint, tests and a build. Keep it green before merging.

## Release (GitHub Actions)

1. Set the version in `package.json` (`"version"`), following semver, and merge it to `main`.
2. Tag that commit and push the tag:

   ```
   git tag v0.2.0
   git push origin v0.2.0
   ```

3. `.github/workflows/release.yml` checks the tag matches `package.json`, runs the checks,
   builds the installer, writes `SHA256SUMS.txt`, and creates a **draft** release with both
   files and generated notes. A version with a hyphen (`0.2.0-beta.1`) becomes a pre-release.
4. Download the installer from the draft, try it on a clean Windows user account (install,
   finish setup, say or type "open my downloads folder", uninstall), then publish the draft.
   Settings → "Check for updates" opens the releases page.

To build an installer without releasing, run the Release workflow by hand (Actions → Release →
Run workflow); the installer is kept as an artifact for 14 days.

## Build locally

`pnpm dist` builds `release/Peb-Setup-<version>.exe` (git ignores `release/`).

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

With a certificate, the release workflow signs when these repository secrets are set (Settings →
Secrets and variables → Actions):

- `WIN_CSC_LINK`: the `.pfx` file as base64 (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("peb.pfx"))`)
- `WIN_CSC_KEY_PASSWORD`: its password

Locally, set the same two variables in the environment of `pnpm dist`. Never put the
certificate or its password in the repository. For Azure Trusted Signing, see
electron-builder's `win.azureSignOptions`.
