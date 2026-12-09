import { readFileSync } from "node:fs";
import { fail, ok, type Result } from "../../shared/result";
import { writeFileAtomic } from "./atomic-write";

export type JsonStore<T> = {
  get: () => T;
  set: (next: T) => Result<T>;
  reset: () => T;
};

// A small validated JSON file. Missing, corrupt or invalid files load the defaults.
export function createJsonStore<T>(
  file: string,
  defaults: T,
  validate: (value: unknown) => Result<T>,
): JsonStore<T> {
  let current = load();

  function load(): T {
    try {
      const result = validate(JSON.parse(readFileSync(file, "utf8")));
      if (result.ok) return result.value;
    } catch {
      // Missing or unreadable: defaults.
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

  return {
    get: () => current,
    set,
    reset: () => {
      const result = set(structuredClone(defaults));
      if (!result.ok) current = structuredClone(defaults);
      return current;
    },
  };
}
