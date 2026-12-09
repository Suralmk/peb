import { fail, ok, type Result } from "../shared/result";
import { isRecord } from "../shared/validate";

// A skill's parameters: one schema both checks what arrives (from the phrase matcher or, later,
// the brain) and describes the tool to the brain as JSON Schema. It rejects; it never fixes up,
// apart from trimming spaces around text.

type JsonSchema = Record<string, unknown>;

export type Field<T, O extends boolean = false> = {
  readonly optional: O;
  check: (value: unknown, name: string) => Result<T>;
  jsonSchema: () => JsonSchema;
};

const hasControlCharacter = (text: string): boolean => {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
};

export function str(limits: { min: number; max: number }): Field<string> {
  return {
    optional: false,
    check: (value, name) => {
      if (typeof value !== "string") return fail(`${name} must be text`);
      const text = value.trim();
      if (text.length < limits.min || text.length > limits.max) {
        return fail(`${name} must be ${String(limits.min)} to ${String(limits.max)} characters`);
      }
      if (hasControlCharacter(text)) return fail(`${name} must be one line of plain text`);
      return ok(text);
    },
    jsonSchema: () => ({ type: "string", minLength: limits.min, maxLength: limits.max }),
  };
}

export function oneOf<const T extends string>(values: readonly T[]): Field<T> {
  return {
    optional: false,
    check: (value, name) =>
      typeof value === "string" && (values as readonly string[]).includes(value)
        ? ok(value as T)
        : fail(`${name} must be one of ${values.join(", ")}`),
    jsonSchema: () => ({ type: "string", enum: [...values] }),
  };
}

export function int(limits: { min: number; max: number }): Field<number> {
  return {
    optional: false,
    check: (value, name) =>
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= limits.min &&
      value <= limits.max
        ? ok(value)
        : fail(
            `${name} must be a whole number from ${String(limits.min)} to ${String(limits.max)}`,
          ),
    jsonSchema: () => ({ type: "integer", minimum: limits.min, maximum: limits.max }),
  };
}

export function optional<T>(field: Field<T>): Field<T | undefined, true> {
  return { ...field, optional: true };
}

type Shape = Record<string, Field<unknown, boolean>>;

export type ParamsOf<S extends Shape> = {
  [K in keyof S as S[K]["optional"] extends true ? never : K]: S[K] extends Field<infer T, boolean>
    ? T
    : never;
} & {
  [K in keyof S as S[K]["optional"] extends true ? K : never]?: S[K] extends Field<infer T, boolean>
    ? Exclude<T, undefined>
    : never;
};

export type ParamsSchema<P> = {
  parse: (value: unknown) => Result<P>;
  jsonSchema: () => JsonSchema;
};

export function params<S extends Shape>(shape: S): ParamsSchema<ParamsOf<S>> {
  return {
    parse: (value) => {
      if (!isRecord(value)) return fail("parameters must be an object");
      for (const key of Object.keys(value)) {
        if (!Object.hasOwn(shape, key)) return fail(`${key} is not a parameter`);
      }
      const out: Record<string, unknown> = {};
      for (const [key, field] of Object.entries(shape)) {
        const given = Object.hasOwn(value, key) ? value[key] : undefined;
        if (given === undefined) {
          if (field.optional) continue;
          return fail(`${key} is missing`);
        }
        const checked = field.check(given, key);
        if (!checked.ok) return checked;
        out[key] = checked.value;
      }
      return ok(out as ParamsOf<S>);
    },
    jsonSchema: () => ({
      type: "object",
      properties: Object.fromEntries(Object.entries(shape).map(([k, f]) => [k, f.jsonSchema()])),
      required: Object.entries(shape)
        .filter(([, f]) => !f.optional)
        .map(([k]) => k),
      additionalProperties: false,
    }),
  };
}
