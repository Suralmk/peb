import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readLocalState, saveLocalStateSafely, writeLocalState } from "../../src/main/local-state";

const tempFile = (): string => join(mkdtempSync(join(tmpdir(), "peb-")), "state.json");

describe("local state", () => {
  it("uses defaults when the file is missing", () => {
    expect(readLocalState(tempFile())).toEqual({ startupInitialised: false });
  });

  it("uses defaults when the file is not JSON", () => {
    const file = tempFile();
    writeFileSync(file, "{not json");
    expect(readLocalState(file)).toEqual({ startupInitialised: false });
  });

  it("uses defaults when a value has the wrong type", () => {
    const file = tempFile();
    writeFileSync(file, JSON.stringify({ startupInitialised: "yes" }));
    expect(readLocalState(file)).toEqual({ startupInitialised: false });
  });

  it("reads back what it wrote", () => {
    const file = tempFile();
    writeLocalState(file, { startupInitialised: true });
    expect(readLocalState(file)).toEqual({ startupInitialised: true });
  });
});

describe("saveLocalStateSafely", () => {
  it("reports failure instead of throwing when the folder cannot be written", () => {
    const blocker = tempFile();
    writeFileSync(blocker, "a file, not a folder");
    const errors: unknown[] = [];
    const saved = saveLocalStateSafely(
      join(blocker, "state.json"),
      { startupInitialised: true },
      (e) => errors.push(e),
    );
    expect(saved).toBe(false);
    expect(errors).toHaveLength(1);
  });

  it("reports success when the state is written", () => {
    const file = tempFile();
    expect(saveLocalStateSafely(file, { startupInitialised: true }, () => undefined)).toBe(true);
    expect(readLocalState(file)).toEqual({ startupInitialised: true });
  });
});
