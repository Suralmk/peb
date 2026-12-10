import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createFileFinder } from "../../src/main/capabilities/file-finder";

function tree() {
  const root = mkdtempSync(join(tmpdir(), "peb-files-"));
  const docs = join(root, "Documents");
  const deep = join(docs, "a", "b", "c", "d", "e", "f", "g");
  for (const dir of [
    docs,
    join(docs, "work"),
    join(docs, "node_modules", "x"),
    join(docs, ".git"),
    deep,
  ]) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(join(docs, "CV.pdf"), "");
  writeFileSync(join(docs, "work", "cv-2025-draft.docx"), "");
  writeFileSync(join(docs, "budget.xlsx"), "");
  writeFileSync(join(docs, "notes.txt"), "");
  writeFileSync(join(docs, "work", "notes.txt"), "");
  writeFileSync(join(docs, "node_modules", "x", "secret-budget.txt"), "");
  writeFileSync(join(docs, ".git", "budget-config"), "");
  writeFileSync(join(deep, "too-deep-budget.txt"), "");
  return { root, docs };
}

describe("createFileFinder", () => {
  it("finds a file by its name without the extension first", async () => {
    const { docs } = tree();
    const finder = createFileFinder({ roots: () => [docs] });
    const found = await finder.find("cv");
    expect(found.kind).toBe("one");
    expect(found.kind === "one" && found.item.name).toBe("CV.pdf");
  });

  it("finds by full name, and by part of the name", async () => {
    const { docs } = tree();
    const finder = createFileFinder({ roots: () => [docs] });
    const full = await finder.find("budget.xlsx");
    expect(full.kind === "one" && full.item.path).toBe(join(docs, "budget.xlsx"));
    const part = await finder.find("draft");
    expect(part.kind === "one" && part.item.name).toBe("cv-2025-draft.docx");
  });

  it("asks when several files have the same name, naming at most three", async () => {
    const { docs } = tree();
    const found = await createFileFinder({ roots: () => [docs] }).find("notes");
    expect(found.kind).toBe("many");
    expect(found.kind === "many" && [...found.names].sort()).toEqual([
      "notes.txt (in Documents)",
      "notes.txt (in work)",
    ]);
  });

  it("skips hidden folders, node_modules and anything too deep", async () => {
    const { docs } = tree();
    const found = await createFileFinder({ roots: () => [docs] }).find("budget");
    expect(found.kind === "one" && found.item.name).toBe("budget.xlsx");
  });

  it("does not follow links out of the user's folders", async () => {
    const { root, docs } = tree();
    const outside = join(root, "outside");
    mkdirSync(outside);
    writeFileSync(join(outside, "passwords.txt"), "");
    try {
      symlinkSync(outside, join(docs, "link"), "junction");
    } catch {
      return; // Links not allowed here: nothing to check.
    }
    expect((await createFileFinder({ roots: () => [docs] }).find("passwords")).kind).toBe("none");
  });

  it("reuses its list for a while instead of walking again", async () => {
    const { docs } = tree();
    let now = 0;
    const finder = createFileFinder({ roots: () => [docs], now: () => now });
    await finder.find("cv");
    writeFileSync(join(docs, "new-file.txt"), "");
    expect((await finder.find("new-file")).kind).toBe("none");
    now += 6 * 60_000;
    expect((await finder.find("new-file")).kind).toBe("one");
  });

  it("ignores roots that don't exist", async () => {
    const { docs } = tree();
    const found = await createFileFinder({ roots: () => [join(docs, "nope"), docs] }).find("cv");
    expect(found.kind).toBe("one");
  });
});
