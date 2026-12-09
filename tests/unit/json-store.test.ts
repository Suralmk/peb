import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
    expect(store.reset()).toEqual({ ok: true, value: DEFAULTS });
    expect(store.get()).toEqual(DEFAULTS);
  });
});

type Prefs = { a: number; nested: { x: number; y: number } };
const PREFS: Prefs = { a: 1, nested: { x: 1, y: 1 } };
const validatePrefs = (v: unknown): Result<Prefs> => {
  const p = v as Prefs;
  const keys = (o: object) => Object.keys(o).sort().join();
  return typeof v === "object" &&
    v !== null &&
    keys(v) === "a,nested" &&
    typeof p.a === "number" &&
    p.a < 100 &&
    typeof p.nested === "object" &&
    keys(p.nested) === "x,y"
    ? ok(p)
    : fail("bad prefs");
};

describe("createJsonStore keeps saved choices", () => {
  it("fills in keys added since the file was written", () => {
    const file = tempFile();
    writeFileSync(file, JSON.stringify({ a: 7, nested: { x: 5 } }));
    expect(createJsonStore(file, PREFS, validatePrefs).get()).toEqual({
      a: 7,
      nested: { x: 5, y: 1 },
    });
  });

  it("reads a file saved with a byte order mark", () => {
    const file = tempFile();
    writeFileSync(file, "﻿" + JSON.stringify({ a: 7, nested: { x: 2, y: 3 } }));
    expect(createJsonStore(file, PREFS, validatePrefs).get().a).toBe(7);
  });

  it("never fixes up a wrong value, and keeps the bad file aside", () => {
    const file = tempFile();
    writeFileSync(file, JSON.stringify({ a: 500, nested: { x: 1, y: 1 } }));
    expect(createJsonStore(file, PREFS, validatePrefs).get()).toEqual(PREFS);
    expect(JSON.parse(readFileSync(`${file}.bad`, "utf8"))).toEqual({
      a: 500,
      nested: { x: 1, y: 1 },
    });
  });
});

describe("createJsonStore reset", () => {
  it("removes the file when it cannot be rewritten", () => {
    const file = tempFile();
    const store = createJsonStore(file, DEFAULTS, validate);
    store.set({ size: 7 });
    // A folder where the temp file should go makes the rewrite fail.
    mkdirSync(`${file}.tmp`);
    const result = store.reset();
    expect(result.ok).toBe(true);
    expect(existsSync(file)).toBe(false);
    expect(store.get()).toEqual(DEFAULTS);
  });

  it("counts a file that was never written as forgotten", () => {
    const blocker = tempFile();
    writeFileSync(blocker, "a file, not a folder");
    const store = createJsonStore(join(blocker, "box.json"), DEFAULTS, validate);
    // Nothing was ever saved, so there is nothing on disk to forget: that counts as done.
    expect(store.reset().ok).toBe(true);
  });
});
