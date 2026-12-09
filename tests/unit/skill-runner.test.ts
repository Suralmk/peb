import { describe, expect, it } from "vitest";
import type { OrbState } from "../../src/shared/orb";
import { createSkillRunner } from "../../src/main/skill-runner";
import type { SkillResult } from "../../src/skills/skill";

function setup(result: SkillResult) {
  const states: OrbState[] = [];
  const logged: { message: string; ok: boolean }[] = [];
  const runner = createSkillRunner({
    run: () => Promise.resolve(result),
    setOrb: (s) => states.push(s),
    log: (e) => logged.push({ message: e.message, ok: e.ok }),
    now: () => new Date("2026-12-09T10:00:00Z"),
  });
  return { runner, states, logged };
}

describe("createSkillRunner", () => {
  it("shows working then done, and logs a success", async () => {
    const { runner, states, logged } = setup({ ok: true, message: "Opened Spotify." });
    expect(await runner.run({ skill: "open-app", params: { app: "spotify" } })).toEqual({
      ok: true,
      message: "Opened Spotify.",
    });
    expect(states).toEqual(["working", "done"]);
    expect(logged).toEqual([{ message: "Opened Spotify.", ok: true }]);
  });

  it("goes back to idle on failure and keeps it out of Recent", async () => {
    const { runner, states, logged } = setup({
      ok: false,
      message: "I couldn't find an app called x.",
    });
    await runner.run({ skill: "open-app", params: { app: "x" } });
    expect(states).toEqual(["working", "idle"]);
    expect(logged).toEqual([]);
  });
});
