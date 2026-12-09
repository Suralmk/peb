// The only web pages the app can open. The window asks by id, never by address.
export const LINKS = {
  repo: "https://github.com/Suralmk/peb",
  contributing: "https://github.com/Suralmk/peb/blob/main/CONTRIBUTING.md",
} as const;

export type LinkId = keyof typeof LINKS;

export const isLinkId = (value: unknown): value is LinkId =>
  typeof value === "string" && Object.hasOwn(LINKS, value);
