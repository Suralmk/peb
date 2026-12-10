// Small checks for data that crosses into the main process. They reject; they never fix up.

export type Check = (value: unknown, path: string) => string | undefined;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const bool: Check = (v, p) =>
  typeof v === "boolean" ? undefined : `${p} must be true or false`;

export const text =
  (min: number, max: number): Check =>
  (v, p) =>
    typeof v === "string" && v.length >= min && v.length <= max
      ? undefined
      : `${p} must be text of ${String(min)} to ${String(max)} characters`;

export const oneOf =
  (options: readonly string[]): Check =>
  (v, p) =>
    typeof v === "string" && options.includes(v)
      ? undefined
      : `${p} must be one of ${options.join(", ")}`;

export const intRange =
  (min: number, max: number): Check =>
  (v, p) =>
    typeof v === "number" && Number.isInteger(v) && v >= min && v <= max
      ? undefined
      : `${p} must be a whole number from ${String(min)} to ${String(max)}`;

// An object with exactly these keys, each passing its check.
export const shape =
  (checks: Record<string, Check>): Check =>
  (v, p) => {
    if (!isRecord(v)) return `${p} must be an object`;
    // Own keys only: `in` would also accept constructor, toString, __proto__ and friends.
    for (const key of Object.keys(v))
      if (!Object.hasOwn(checks, key)) return `${p}.${key} is not allowed`;
    for (const [key, check] of Object.entries(checks)) {
      const error = check(v[key], `${p}.${key}`);
      if (error !== undefined) return error;
    }
    return undefined;
  };

export const list =
  (item: Check, max: number): Check =>
  (v, p) => {
    if (!Array.isArray(v)) return `${p} must be a list`;
    if (v.length > max) return `${p} can have at most ${String(max)} items`;
    for (const [i, entry] of v.entries()) {
      const error = item(entry, `${p}[${String(i)}]`);
      if (error !== undefined) return error;
    }
    return undefined;
  };

// A field that may be left out; when present it must pass the check.
export const maybe =
  (check: Check): Check =>
  (v, p) =>
    v === undefined ? undefined : check(v, p);
