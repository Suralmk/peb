import { readFileSync, renameSync, rmSync } from "node:fs";
import { fail, ok, type Result } from "../../shared/result";
import { isRecord } from "../../shared/validate";
import { writeFileAtomic } from "./atomic-write";

export type JsonStore<T> = {
  get: () => T;
  set: (next: T) => Result<T>;
  // Back to the defaults, on disk too. Fails only if the old data may still be on disk.
  reset: () => Result<T>;
};

const BOM = String.fromCharCode(0xfeff);

// Fills keys the file does not have yet (added in a later version) from the defaults, one level
// into nested objects. Values the file does have are kept as they are, right or wrong.
function fillMissing(defaults: unknown, value: unknown): unknown {
  if (!isRecord(defaults) || !isRecord(value)) return value;
  const out: Record<string, unknown> = { ...value };
  for (const [key, fallback] of Object.entries(defaults)) {
    out[key] = Object.hasOwn(value, key) ? fillMissing(fallback, value[key]) : fallback;
  }
  return out;
}

// A small validated JSON file. A missing file loads the defaults. A file with a wrong value is
// moved aside (`.bad`) and the defaults are used: nothing is silently fixed up.
export function createJsonStore<T>(
  file: string,
  defaults: T,
  validate: (value: unknown) => Result<T>,
): JsonStore<T> {
  let current = load();

  function load(): T {
    let text: string;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      return structuredClone(defaults);
    }
    try {
      // Notepad may save UTF-8 with a byte order mark.
      const parsed: unknown = JSON.parse(text.startsWith(BOM) ? text.slice(1) : text);
      const result = validate(fillMissing(defaults, parsed));
      if (result.ok) return result.value;
    } catch {
      // Not JSON: set aside below.
    }
    try {
      renameSync(file, `${file}.bad`);
    } catch {
      // Keeping it aside is a courtesy; the defaults are used either way.
    }
    return structuredClone(defaults);
  }

  function set(next: T): Result<T> {
    const result = validate(next);
    if (!result.ok) return result;
    try {
      writeFileAtomic(file, JSON.stringify(result.value, null, 2));
    } catch (error) {
      return fail(`could not save: ${error instanceof Error ? error.message : String(error)}`);
    }
    current = result.value;
    return ok(current);
  }

  function reset(): Result<T> {
    const saved = set(structuredClone(defaults));
    if (saved.ok) return saved;
    try {
      rmSync(file, { force: true });
    } catch {
      return fail("I couldn't remove the saved file.");
    }
    current = structuredClone(defaults);
    return ok(current);
  }

  return { get: () => current, set, reset };
}
