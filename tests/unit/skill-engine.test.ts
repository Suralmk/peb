import { describe, expect, it } from "vitest";
import type { Capabilities } from "../../src/skills/capabilities";
import { runSkill } from "../../src/skills/engine";
import { params, str } from "../../src/skills/schema";
import { defineSkill, done, type AnySkill } from "../../src/skills/skill";

const ran: string[] = [];
const echo = defineSkill({
  name: "echo",
  group: "open-apps",
  description: "Repeats a word.",
  examples: ["echo hello"],
  params: params({ word: str({ min: 1, max: 20 }) }),
  run: (p) => {
    ran.push(p.word);
    return Promise.resolve(done(`I said ${p.word}.`));
  },
});
const boom = defineSkill({
  name: "boom",
  group: "find-files",
  description: "Always throws.",
  examples: [],
  params: params({}),
  run: () => Promise.reject(new Error("secret path C:/x")),
});

const registry: AnySkill[] = [echo, boom];
const ctx = {} as Capabilities;
const deps = (enabled = true) => ({ registry, isEnabled: () => enabled, ctx });

describe("runSkill", () => {
  it("runs a registered, enabled skill with checked parameters", async () => {
    expect(await runSkill({ skill: "echo", params: { word: " hi " } }, deps())).toEqual({
      ok: true,
      message: "I said hi.",
    });
    expect(ran).toContain("hi");
  });

  it("refuses a skill that does not exist", async () => {
    expect(await runSkill({ skill: "format-disk", params: {} }, deps())).toEqual({
      ok: false,
      message: "I don't know how to do that yet.",
    });
  });

  it("refuses a skill whose group is turned off", async () => {
    const result = await runSkill({ skill: "echo", params: { word: "hi" } }, deps(false));
    expect(result).toEqual({
      ok: false,
      message: "That skill is turned off. You can turn it on in Skills.",
    });
  });

  it("rejects invalid parameters with a plain message and does not run", async () => {
    const before = ran.length;
    const result = await runSkill({ skill: "echo", params: { word: "", extra: 1 } }, deps());
    // Plain words only: no parameter names or limits in front of the user.
    expect(result).toEqual({
      ok: false,
      message: "I couldn't do that. Try saying it a shorter or simpler way.",
    });
    expect(ran.length).toBe(before);
  });

  it("rejects a request that is not the right shape", async () => {
    expect((await runSkill("echo hi", deps())).ok).toBe(false);
    expect((await runSkill({ skill: 5, params: {} }, deps())).ok).toBe(false);
    expect((await runSkill({ skill: "constructor", params: {} }, deps())).ok).toBe(false);
  });

  it("turns a thrown error into a plain message without the details", async () => {
    const result = await runSkill({ skill: "boom", params: {} }, deps());
    expect(result).toEqual({ ok: false, message: "Something went wrong. I couldn't do that." });
  });
});
