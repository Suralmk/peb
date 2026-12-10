// The only web pages the app can open. The window asks by id, never by address.
export const LINKS = {
  repo: "https://github.com/Suralmk/peb",
  contributing: "https://github.com/Suralmk/peb/blob/main/CONTRIBUTING.md",
  // No auto-update in v1 (ADR 0007): "Check for updates" opens the releases page.
  releases: "https://github.com/Suralmk/peb/releases",
} as const;

export type LinkId = keyof typeof LINKS;

export const isLinkId = (value: unknown): value is LinkId =>
  typeof value === "string" && Object.hasOwn(LINKS, value);
