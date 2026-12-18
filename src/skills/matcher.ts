import type { SearchSite } from "./web-search";

// The fast path for typed (and later spoken) requests: a few fixed phrase patterns that produce
// the same `{ skill, params }` the brain would. Whatever it returns still goes through the engine
// (registered, enabled, parameters checked). Text it doesn't recognise returns undefined.

export type SkillRequest = { skill: string; params: Record<string, string> };

const SITE_WORDS: Record<string, SearchSite> = {
  google: "google",
  youtube: "youtube",
  bing: "bing",
  duckduckgo: "duckduckgo",
  "duck duck go": "duckduckgo",
  github: "github",
  wikipedia: "wikipedia",
};
const SITE_PATTERN = Object.keys(SITE_WORDS).join("|");

const EDITORS: Record<string, "vscode" | "cursor" | undefined> = {
  "vs code": "vscode",
  vscode: "vscode",
  "visual studio code": "vscode",
  code: "vscode",
  cursor: "cursor",
  "my editor": undefined,
  "the editor": undefined,
  "my code editor": undefined,
  editor: undefined,
};
const EDITOR_PATTERN = Object.keys(EDITORS)
  .sort((a, b) => b.length - a.length)
  .join("|");

// A target is a link when it says so (http://, https://, www.) or is a bare domain ending in a
// common web ending typed in lowercase. "Paint.NET", "node.js" and "notes.txt" stay app names.
const EXPLICIT_LINK = /^(https?:\/\/|www\.)\S+$/i;
const BARE_DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.([a-z]{2,})(\/\S*)?$/i;
const WEB_ENDINGS = new Set(
  "com org net io dev app ai co edu gov info me tv gg xyz so sh fm ly us uk de fr ca au in et".split(
    " ",
  ),
);

// "Close this", "close the window": the window in front, not an app by name. Left to the brain.
const PRONOUNS = /^(?:it|this|that|this\s+(?:one|app|window)|the\s+(?:app|window))$/i;

function isLink(target: string): boolean {
  if (EXPLICIT_LINK.test(target)) return true;
  const ending = BARE_DOMAIN.exec(target)?.[2];
  return ending !== undefined && WEB_ENDINGS.has(ending);
}

function clean(text: string): string {
  return text
    .trim()
    .replace(/^(hey|hi|ok)\s+peb\b[\s,.!:]*/i, "")
    .replace(/^please\s+/i, "")
    .replace(/[\s.!?]+$/, "")
    .replace(/\s+please$/i, "")
    .trim();
}

// "my portfolio folder" → "portfolio", unless the user named a folder "my portfolio".
function folderName(raw: string, folders: readonly string[]): string {
  const known = (name: string) => folders.some((f) => f.toLowerCase() === name.toLowerCase());
  const trimmed = raw.replace(/\s+(folder|project|directory)$/i, "").trim();
  if (known(trimmed)) return trimmed;
  return trimmed.replace(/^(my|the)\s+/i, "").trim();
}

export function matchPhrase(text: string, folders: readonly string[]): SkillRequest | undefined {
  const t = clean(text);
  if (t === "") return undefined;

  // Searches: "search YouTube for X", "search X on GitHub", "search for X", "google X".
  let m = new RegExp(String.raw`^(?:search|look up)\s+(${SITE_PATTERN})\s+for\s+(.+)$`, "i").exec(
    t,
  );
  if (m?.[1] !== undefined && m[2] !== undefined) {
    return search(m[2], SITE_WORDS[m[1].toLowerCase()]);
  }
  m = new RegExp(
    String.raw`^(?:search|look up)\s+(?:for\s+)?(.+?)\s+on\s+(${SITE_PATTERN})$`,
    "i",
  ).exec(t);
  if (m?.[1] !== undefined && m[2] !== undefined) {
    return search(m[1], SITE_WORDS[m[2].toLowerCase()]);
  }
  m = /^(?:search|look up)\s+(?:for\s+)?(.+)$/i.exec(t) ?? /^google\s+(.+)$/i.exec(t);
  if (m?.[1] !== undefined) return search(m[1], undefined);

  // "open X in VS Code" / "in Cursor" / "in my editor".
  m = new RegExp(String.raw`^(?:open|show)\s+(.+?)\s+in\s+(${EDITOR_PATTERN})$`, "i").exec(t);
  if (m?.[1] !== undefined && m[2] !== undefined) {
    const editor = EDITORS[m[2].toLowerCase()];
    const folder = folderName(m[1], folders);
    if (folder === "") return undefined;
    return {
      skill: "open-folder-in-editor",
      params: editor === undefined ? { folder } : { folder, editor },
    };
  }

  // v0.3.1: closing and switching apps, the time, the battery, a screenshot.
  m = /^(?:close|quit)\s+(.+)$/i.exec(t);
  if (m?.[1] !== undefined) {
    const app = m[1].trim();
    return PRONOUNS.test(app) ? undefined : { skill: "close-app", params: { app } };
  }
  m = /^switch\s+(?:back\s+)?to\s+(.+)$/i.exec(t);
  if (m?.[1] !== undefined) {
    const app = m[1].trim();
    return PRONOUNS.test(app) ? undefined : { skill: "switch-to-app", params: { app } };
  }
  if (/^(?:what(?:'s|\s+is)\s+the\s+time|what\s+time\s+is\s+it)(?:\s+now)?$/i.test(t)) {
    return { skill: "date-time", params: { part: "time" } };
  }
  if (
    /^(?:what(?:'s|\s+is)\s+(?:the\s+|today's\s+)?date(?:\s+today)?|what\s+day\s+is\s+it(?:\s+today)?)$/i.test(
      t,
    )
  ) {
    return { skill: "date-time", params: { part: "date" } };
  }
  if (/^(?:take\s+a\s+)?screen\s?shot$/i.test(t)) return { skill: "screenshot", params: {} };
  if (/^(?:how(?:'s|\s+is)\s+)?(?:my\s+|the\s+)?battery(?:\s+level)?$/i.test(t)) {
    return { skill: "battery-status", params: {} };
  }

  // "open X", "launch X", "start X", "go to X".
  m = /^(open|launch|start|run|go\s+to|visit|show(?:\s+me)?)\s+(.+)$/i.exec(t);
  if (m?.[1] === undefined || m[2] === undefined) return undefined;
  const verb = m[1].toLowerCase();
  const target = m[2].trim();

  if (isLink(target)) return { skill: "open-link", params: { url: target } };
  if (verb.startsWith("go") || verb === "visit") return undefined;

  const folder = folderName(target, folders);
  const isFolder =
    /\s+(folder|directory)$/i.test(target) ||
    folders.some((f) => f.toLowerCase() === folder.toLowerCase());
  if (isFolder && folder !== "") return { skill: "open-folder", params: { folder } };
  if (verb.startsWith("show")) return undefined;
  return { skill: "open-app", params: { app: target } };
}

function search(query: string, site: SearchSite | undefined): SkillRequest {
  const q = query.trim();
  // Google is the default, so it is left out rather than named.
  return site === undefined || site === "google"
    ? { skill: "web-search", params: { query: q } }
    : { skill: "web-search", params: { query: q, site } };
}
