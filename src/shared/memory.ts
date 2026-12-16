import { fail, ok, type Result } from "./result";
import { isRecord, list, maybe, oneOf, shape, text, type Check } from "./validate";

export const EDITORS = ["vscode", "cursor", "jetbrains", "none"] as const;
export type Editor = (typeof EDITORS)[number];

export type NamedFolder = { name: string; path: string };

// A request Peb can run again without the brain: the skill and its parameters, checked again by
// the skill engine every time.
export type SavedRequest = { skill: string; params: Record<string, unknown> };

// Something Peb learned. With a request, it is a shortcut: saying `label` runs it (phase 7).
export type LearnedItem = { label: string; value: string; request?: SavedRequest };

// A work mode: one phrase opens a saved set of apps and folders (phase 8).
export type WorkMode = { name: string; apps: string[]; folders: string[] };
export const MAX_MODES = 20;
export const MAX_MODE_ITEMS = 10;

// Something the user asked Peb to remember ("Remember that my sister is Sara"), v0.3.0.
export type Note = { text: string; at: string };
export const MAX_NOTES = 50;
export const MAX_NOTE_CHARS = 200;
// A few lines the user writes about themselves in Memory, for the brain.
export const MAX_ABOUT_CHARS = 300;

export type Memory = {
  profile: { name: string; editor: Editor; browser: string; about: string };
  folders: NamedFolder[];
  learned: LearnedItem[];
  modes: WorkMode[];
  notes: Note[];
};

export const MAX_FOLDERS = 50;

export const DEFAULT_MEMORY: Memory = {
  profile: { name: "", editor: "vscode", browser: "System default", about: "" },
  folders: [],
  learned: [],
  modes: [],
  notes: [],
};

export const MAX_LEARNED_LABEL = 60;
const MAX_PARAMS_JSON = 1000;

const savedRequest: Check = (v, p) => {
  if (!isRecord(v)) return `${p} must be an object`;
  const keys = Object.keys(v);
  if (keys.some((k) => k !== "skill" && k !== "params")) return `${p} has unknown fields`;
  const skill = v["skill"];
  if (typeof skill !== "string" || !/^[a-z][a-z-]{0,59}$/.test(skill)) {
    return `${p}.skill must be a skill name`;
  }
  const params = v["params"];
  if (!isRecord(params)) return `${p}.params must be an object`;
  if (JSON.stringify(params).length > MAX_PARAMS_JSON) return `${p}.params is too large`;
  return undefined;
};

const checkShape: Check = shape({
  profile: shape({
    name: text(0, 60),
    editor: oneOf(EDITORS),
    browser: text(0, 60),
    about: text(0, MAX_ABOUT_CHARS),
  }),
  folders: list(shape({ name: text(1, 40), path: text(1, 260) }), MAX_FOLDERS),
  learned: list(
    shape({ label: text(1, MAX_LEARNED_LABEL), value: text(1, 200), request: maybe(savedRequest) }),
    100,
  ),
  modes: list(
    shape({
      name: text(1, 40),
      apps: list(text(1, 80), MAX_MODE_ITEMS),
      folders: list(text(1, 40), MAX_MODE_ITEMS),
    }),
    MAX_MODES,
  ),
  notes: list(shape({ text: text(1, MAX_NOTE_CHARS), at: text(1, 40) }), MAX_NOTES),
});

export function validateMemory(value: unknown): Result<Memory> {
  const error = checkShape(value, "memory");
  if (error !== undefined) return fail(error);
  const memory = value as Memory;
  const names = new Set<string>();
  for (const folder of memory.folders) {
    const key = folder.name.toLowerCase();
    if (names.has(key)) return fail(`memory.folders has "${folder.name}" twice`);
    names.add(key);
  }
  const modes = new Set<string>();
  for (const mode of memory.modes) {
    const key = mode.name.toLowerCase();
    if (modes.has(key)) return fail(`memory.modes has "${mode.name}" twice`);
    if (mode.apps.length + mode.folders.length === 0) {
      return fail(`memory.modes "${mode.name}" opens nothing`);
    }
    modes.add(key);
  }
  return ok(memory);
}

// Memory saved by an older Peb lacks newer fields: work modes (phase 8), notes and the "about"
// line (v0.3.0). Add them empty so it still loads. (Only for the file on disk; updates from the
// window are never fixed up.)
export function upgradeMemory(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const next: Record<string, unknown> = { ...value };
  if (next["modes"] === undefined) next["modes"] = [];
  if (next["notes"] === undefined) next["notes"] = [];
  const profile = next["profile"];
  if (isRecord(profile) && profile["about"] === undefined) {
    next["profile"] = { ...profile, about: "" };
  }
  return next;
}

// Merges a partial update (profile one level deep; lists replace), then validates the whole.
export function applyMemoryPatch(current: Memory, patch: unknown): Result<Memory> {
  if (!isRecord(patch)) return fail("memory update must be an object");
  const next: Record<string, unknown> = { ...current, ...patch };
  if (patch["profile"] !== undefined) {
    if (!isRecord(patch["profile"])) return fail("memory.profile must be an object");
    next["profile"] = { ...current.profile, ...patch["profile"] };
  }
  return validateMemory(next);
}
