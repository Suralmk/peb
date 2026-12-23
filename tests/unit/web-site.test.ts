import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SKILLS } from "../../src/skills/registry";
import { GROUPS } from "../../web/src/skills";

describe("the website", () => {
  it("lists every skill the app has, once", () => {
    const listed = GROUPS.flatMap((g) => g.skills.map((s) => s.name));
    expect([...listed].sort()).toEqual(SKILLS.map((s) => s.name).sort());
  });

  it("draws the same orb as the app", () => {
    expect(readFileSync("web/src/orb-art.css", "utf8")).toBe(
      readFileSync("src/orb/orb-art.css", "utf8"),
    );
  });
});
