import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readLocalState, writeLocalState } from "../../src/main/local-state";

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
