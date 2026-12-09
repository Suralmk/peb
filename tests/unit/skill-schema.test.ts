import { describe, expect, it } from "vitest";
import { int, oneOf, optional, params, str } from "../../src/skills/schema";

const schema = params({
  name: str({ min: 1, max: 10 }),
  site: optional(oneOf(["google", "youtube"])),
  level: optional(int({ min: 0, max: 100 })),
});

describe("params schema", () => {
  it("accepts valid values and leaves out missing optional ones", () => {
    expect(schema.parse({ name: "spotify" })).toEqual({ ok: true, value: { name: "spotify" } });
    expect(schema.parse({ name: "a", site: "youtube", level: 30 }).ok).toBe(true);
  });

  it("trims text before checking it", () => {
    expect(schema.parse({ name: "  spotify  " })).toEqual({ ok: true, value: { name: "spotify" } });
  });

  it("rejects a missing required value", () => {
    expect(schema.parse({}).ok).toBe(false);
  });

  it("rejects text that is empty, too long or not text", () => {
    expect(schema.parse({ name: "   " }).ok).toBe(false);
    expect(schema.parse({ name: "x".repeat(11) }).ok).toBe(false);
    expect(schema.parse({ name: 5 }).ok).toBe(false);
  });

  it("rejects text with line breaks or control characters", () => {
    expect(schema.parse({ name: "a\nb" }).ok).toBe(false);
    expect(schema.parse({ name: "a\u0000b" }).ok).toBe(false);
  });

  it("rejects an option that is not in the list", () => {
    expect(schema.parse({ name: "a", site: "bing" }).ok).toBe(false);
  });

  it("rejects numbers out of range or not whole", () => {
    expect(schema.parse({ name: "a", level: 101 }).ok).toBe(false);
    expect(schema.parse({ name: "a", level: 1.5 }).ok).toBe(false);
    expect(schema.parse({ name: "a", level: Number.NaN }).ok).toBe(false);
  });

  it("rejects unknown and inherited keys", () => {
    expect(schema.parse({ name: "a", path: "C:\\" }).ok).toBe(false);
    expect(schema.parse({ name: "a", constructor: "x" }).ok).toBe(false);
    expect(schema.parse(JSON.parse('{"name":"a","__proto__":{"x":1}}') as unknown).ok).toBe(false);
  });

  it("rejects things that are not objects", () => {
    expect(schema.parse(null).ok).toBe(false);
    expect(schema.parse(["a"]).ok).toBe(false);
  });

  it("describes itself as JSON Schema for the brain", () => {
    expect(schema.jsonSchema()).toEqual({
      type: "object",
      properties: {
        name: { type: "string", minLength: 1, maxLength: 10 },
        site: { type: "string", enum: ["google", "youtube"] },
        level: { type: "integer", minimum: 0, maximum: 100 },
      },
      required: ["name"],
      additionalProperties: false,
    });
  });
});
