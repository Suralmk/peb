import { describe, expect, it } from "vitest";
import { personalContext } from "../../src/memory/context";
import { DEFAULT_MEMORY, MAX_NOTES, validateMemory, type Memory } from "../../src/shared/memory";
import { remember, REMEMBER_MESSAGES } from "../../src/skills/remember";
import { runSkill } from "../../src/skills/engine";
import { SKILLS } from "../../src/skills/registry";
import type { NoteAdded } from "../../src/skills/capabilities";
import { stubCapabilities } from "../helpers/stub-capabilities";

// A local time, so the test reads the same in every time zone.
const NOW = new Date(2026, 11, 16, 9, 5);

const memoryWith = (over: Partial<Memory>): Memory => ({ ...DEFAULT_MEMORY, ...over });

describe("personalContext", () => {
  it("always gives the date and time on this computer", () => {
    const text = personalContext(DEFAULT_MEMORY, NOW);
    expect(text).toContain("Wednesday, December 16, 2026, 9:05 AM");
    expect(text).not.toContain("name is");
    expect(text).not.toContain("remember");
  });

  it("adds the name, the about line, notes and folder and mode names", () => {
    const text = personalContext(
      memoryWith({
        profile: { ...DEFAULT_MEMORY.profile, name: "Sami", about: "I'm a designer." },
        notes: [{ text: "Sami's sister is Sara", at: "2026-12-16T09:00:00Z" }],
        folders: [{ name: "portfolio", path: "D:/secret/portfolio" }],
        modes: [{ name: "Work", apps: ["Slack"], folders: [] }],
      }),
      NOW,
    );
    expect(text).toContain("The user's name is Sami.");
    expect(text).toContain("What the user says about themselves: I'm a designer.");
    expect(text).toContain("- Sami's sister is Sara");
    expect(text).toContain("saved folders: portfolio.");
    expect(text).toContain("work modes: Work.");
  });

  it("never sends folder paths", () => {
    const text = personalContext(
      memoryWith({ folders: [{ name: "portfolio", path: "D:/secret/portfolio" }] }),
      NOW,
    );
    expect(text).not.toContain("D:/secret");
  });
});

describe("memory notes and about", () => {
  it("accepts notes and an about line within their limits", () => {
    const note = { text: "Sister is Sara", at: "2026-12-16T09:00:00Z" };
    expect(validateMemory(memoryWith({ notes: [note] })).ok).toBe(true);
    expect(validateMemory(memoryWith({ notes: [{ ...note, text: "" }] })).ok).toBe(false);
    expect(validateMemory(memoryWith({ notes: [{ ...note, extra: 1 }] as never })).ok).toBe(false);
    expect(
      validateMemory(memoryWith({ notes: Array.from({ length: MAX_NOTES + 1 }, () => note) })).ok,
    ).toBe(false);
    const about = (text: string) =>
      validateMemory(memoryWith({ profile: { ...DEFAULT_MEMORY.profile, about: text } })).ok;
    expect(about("I like short answers.")).toBe(true);
    expect(about("x".repeat(301))).toBe(false);
  });
});

describe("remember", () => {
  const withNotes = (answer: NoteAdded, seen: string[] = []) => ({
    ...stubCapabilities(),
    notes: {
      add: (text: string) => {
        seen.push(text);
        return Promise.resolve(answer);
      },
    },
  });

  it("saves the fact and says so", async () => {
    const seen: string[] = [];
    expect(await remember.run({ fact: "Sami's sister is Sara" }, withNotes("saved", seen))).toEqual(
      { ok: true, message: REMEMBER_MESSAGES.saved },
    );
    expect(seen).toEqual(["Sami's sister is Sara"]);
  });

  it("says when it already knows it", async () => {
    expect(await remember.run({ fact: "x is y" }, withNotes("known"))).toEqual({
      ok: true,
      message: REMEMBER_MESSAGES.known,
    });
  });

  it("fails plainly when memory is full or can't be saved", async () => {
    expect(await remember.run({ fact: "x is y" }, withNotes("full"))).toEqual({
      ok: false,
      message: REMEMBER_MESSAGES.full,
    });
    expect((await remember.run({ fact: "x is y" }, withNotes("failed"))).ok).toBe(false);
  });

  it("goes through the engine: checked parameters, off with its group", async () => {
    const run = (request: unknown, enabled = true) =>
      runSkill(request, { registry: SKILLS, isEnabled: () => enabled, ctx: withNotes("saved") });
    expect((await run({ skill: "remember", params: { fact: "I'm vegetarian" } })).ok).toBe(true);
    expect((await run({ skill: "remember", params: { fact: "x".repeat(201) } })).ok).toBe(false);
    expect((await run({ skill: "remember", params: { fact: "a\nb" } })).ok).toBe(false);
    expect((await run({ skill: "remember", params: {} })).ok).toBe(false);
    expect((await run({ skill: "remember", params: { fact: "ok fact" } }, false)).ok).toBe(false);
  });
});
