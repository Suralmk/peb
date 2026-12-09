import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createJsonStore } from "../../src/main/store/json-store";
import { fail, ok, type Result } from "../../src/shared/result";

type Box = { size: number };
const DEFAULTS: Box = { size: 1 };
const validate = (v: unknown): Result<Box> =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as Box).size === "number" &&
  (v as Box).size < 100
    ? ok(v as Box)
    : fail("bad box");
const tempFile = (): string => join(mkdtempSync(join(tmpdir(), "peb-store-")), "box.json");

describe("createJsonStore", () => {
  it("uses defaults when the file is missing", () => {
    expect(createJsonStore(tempFile(), DEFAULTS, validate).get()).toEqual(DEFAULTS);
  });

  it("uses defaults when the file is not JSON", () => {
    const file = tempFile();
    writeFileSync(file, "{oops");
    expect(createJsonStore(file, DEFAULTS, validate).get()).toEqual(DEFAULTS);
  });

  it("uses defaults when the file has the wrong shape", () => {
    const file = tempFile();
    writeFileSync(file, JSON.stringify({ size: 500 }));
    expect(createJsonStore(file, DEFAULTS, validate).get()).toEqual(DEFAULTS);
  });

  it("saves a valid value and leaves no temp file", () => {
    const file = tempFile();
    const store = createJsonStore(file, DEFAULTS, validate);
    expect(store.set({ size: 7 }).ok).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ size: 7 });
    expect(existsSync(`${file}.tmp`)).toBe(false);
    expect(createJsonStore(file, DEFAULTS, validate).get()).toEqual({ size: 7 });
  });

  it("refuses an invalid value and keeps the file as it was", () => {
    const file = tempFile();
    const store = createJsonStore(file, DEFAULTS, validate);
    store.set({ size: 7 });
    expect(store.set({ size: 999 }).ok).toBe(false);
    expect(store.get()).toEqual({ size: 7 });
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ size: 7 });
  });

  it("reports a failed write and keeps the old value", () => {
    const blocker = tempFile();
    writeFileSync(blocker, "a file, not a folder");
    const store = createJsonStore(join(blocker, "box.json"), DEFAULTS, validate);
    expect(store.set({ size: 3 }).ok).toBe(false);
    expect(store.get()).toEqual(DEFAULTS);
  });

  it("resets to defaults", () => {
    const store = createJsonStore(tempFile(), DEFAULTS, validate);
    store.set({ size: 9 });
    expect(store.reset()).toEqual(DEFAULTS);
    expect(store.get()).toEqual(DEFAULTS);
  });
});
