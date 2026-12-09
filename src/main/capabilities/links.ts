import { fail, ok, type Result } from "../../shared/result";

export const MAX_URL_LENGTH = 2000;
const BARE_DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/\S*)?$/i;

// Only web pages: http and https. A bare domain ("github.com") becomes https. Everything else
// (file:, javascript:, ms-settings:, other app schemes) is refused.
export function toWebUrl(text: string): Result<string> {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed.length > MAX_URL_LENGTH) return fail("That isn't a web link.");
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? trimmed
    : BARE_DOMAIN.test(trimmed)
      ? `https://${trimmed}`
      : undefined;
  if (candidate === undefined) return fail("That isn't a web link.");
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return fail("That isn't a web link.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return fail("I only open web links.");
  if (url.href.length > MAX_URL_LENGTH) return fail("That link is too long.");
  return ok(url.href);
}
