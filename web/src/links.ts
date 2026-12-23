const REPO = "https://github.com/Suralmk/peb";

export const LINKS = {
  repo: REPO,
  // Always the newest published installer.
  download: `${REPO}/releases/latest`,
  contributing: `${REPO}/blob/main/CONTRIBUTING.md`,
  issues: `${REPO}/issues`,
  licence: `${REPO}/blob/main/LICENSE`,
} as const;
