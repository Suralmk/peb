import { fail, ok, type Result } from "./result";
import { bool, isRecord, list, oneOf, shape, text, type Check } from "./validate";

export const EDITORS = ["vscode", "cursor", "jetbrains", "none"] as const;
export type Editor = (typeof EDITORS)[number];

export type NamedFolder = { name: string; path: string };

export type Memory = {
  profile: { name: string; editor: Editor; browser: string };
  folders: NamedFolder[];
  learned: { label: string; value: string }[];
  keepLearning: boolean;
};

export const MAX_FOLDERS = 50;

export const DEFAULT_MEMORY: Memory = {
  profile: { name: "", editor: "vscode", browser: "System default" },
  folders: [],
  learned: [],
  keepLearning: true,
};

const checkShape: Check = shape({
  profile: shape({ name: text(0, 60), editor: oneOf(EDITORS), browser: text(0, 60) }),
  folders: list(shape({ name: text(1, 40), path: text(1, 260) }), MAX_FOLDERS),
  learned: list(shape({ label: text(1, 60), value: text(1, 200) }), 100),
  keepLearning: bool,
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
  return ok(memory);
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
