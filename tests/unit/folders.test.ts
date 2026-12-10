import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createFolderFinder } from "../../src/main/capabilities/folders";
import type { NamedFolder } from "../../src/shared/memory";

function world() {
  // The long form: on some machines (GitHub's runners) the temp folder is an 8.3 short name like
  // RUNNER~1, and the finder reports real, long paths.
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "peb-folders-")));
  const home = join(root, "home");
  const outside = join(root, "outside");
  for (const dir of [
    home,
    outside,
    join(home, "Downloads"),
    join(home, "code", "portfolio"),
    join(outside, "work"),
  ]) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(join(home, "notes.txt"), "x");
  // A known folder that really lives outside home (moved to another drive, for example).
  symlinkSync(outside, join(home, "Videos"), "junction");
  return { root, home, outside };
}

function finder(w: ReturnType<typeof world>, saved: NamedFolder[]) {
  return createFolderFinder({
    home: w.home,
    saved: () => saved,
    known: () => [
      { name: "Downloads", path: join(w.home, "Downloads") },
      { name: "Videos", path: join(w.home, "Videos") },
      { name: "Music", path: join(w.home, "Music") },
    ],
  });
}

describe("createFolderFinder", () => {
  it("finds a known folder inside home", async () => {
    const w = world();
    const result = await finder(w, []).find("downloads");
    expect(result.kind === "one" && result.item.name).toBe("Downloads");
  });

  it("finds a folder the user saved, even outside home", async () => {
    const w = world();
    const result = await finder(w, [{ name: "work", path: join(w.outside, "work") }]).find("Work");
    expect(result.kind).toBe("one");
  });

  it("prefers the user's own name over a known folder", async () => {
    const w = world();
    const mine = { name: "Downloads", path: join(w.home, "code", "portfolio") };
    const result = await finder(w, [mine]).find("downloads");
    expect(result.kind === "one" && result.item.path).toBe(mine.path);
  });

  it("opens a known folder that Windows keeps outside home (a moved Downloads or Videos)", async () => {
    const w = world();
    const result = await finder(w, []).find("videos");
    expect(result.kind === "one" && result.item.name).toBe("Videos");
  });

  it("says when a folder no longer exists", async () => {
    const w = world();
    expect(await finder(w, []).find("music")).toEqual({ kind: "missing", name: "Music" });
  });

  it("says when the saved path is a file, not a folder", async () => {
    const w = world();
    const result = await finder(w, [{ name: "notes", path: join(w.home, "notes.txt") }]).find(
      "notes",
    );
    expect(result).toEqual({ kind: "missing", name: "notes" });
  });

  it("finds nothing for an unknown name", async () => {
    const w = world();
    expect(await finder(w, []).find("taxes")).toEqual({ kind: "none" });
  });
});
