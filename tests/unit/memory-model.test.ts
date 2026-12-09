import { describe, expect, it } from "vitest";
import { applyMemoryPatch, DEFAULT_MEMORY, validateMemory } from "../../src/shared/memory";

const folder = (name: string) => ({ name, path: "C:\\Users\\you\\" + name });

describe("validateMemory", () => {
  it("accepts the defaults", () => {
    expect(validateMemory(DEFAULT_MEMORY).ok).toBe(true);
  });

  it("rejects a name longer than 60 characters", () => {
    const memory = {
      ...DEFAULT_MEMORY,
      profile: { ...DEFAULT_MEMORY.profile, name: "x".repeat(61) },
    };
    expect(validateMemory(memory).ok).toBe(false);
  });

  it("rejects duplicate folder names, ignoring case", () => {
    expect(
      validateMemory({ ...DEFAULT_MEMORY, folders: [folder("Portfolio"), folder("portfolio")] }).ok,
    ).toBe(false);
  });

  it("rejects more than 50 folders", () => {
    const folders = Array.from({ length: 51 }, (_, i) => folder(`f${String(i)}`));
    expect(validateMemory({ ...DEFAULT_MEMORY, folders }).ok).toBe(false);
  });

  it("rejects an empty folder path", () => {
    expect(validateMemory({ ...DEFAULT_MEMORY, folders: [{ name: "a", path: "" }] }).ok).toBe(
      false,
    );
  });

  it("rejects an unknown editor", () => {
    const memory = { ...DEFAULT_MEMORY, profile: { ...DEFAULT_MEMORY.profile, editor: "vim" } };
    expect(validateMemory(memory).ok).toBe(false);
  });
});

describe("applyMemoryPatch", () => {
  it("changes the name and keeps the editor", () => {
    const result = applyMemoryPatch(DEFAULT_MEMORY, { profile: { name: "Sami" } });
    expect(result.ok && result.value.profile).toEqual({ ...DEFAULT_MEMORY.profile, name: "Sami" });
  });

  it("replaces the folder list", () => {
    const result = applyMemoryPatch(DEFAULT_MEMORY, { folders: [folder("portfolio")] });
    expect(result.ok && result.value.folders).toEqual([folder("portfolio")]);
  });
});

describe("keys that exist on every object", () => {
  it("rejects them at the top level, in the profile and in list items", () => {
    expect(applyMemoryPatch(DEFAULT_MEMORY, { hasOwnProperty: 1 }).ok).toBe(false);
    expect(applyMemoryPatch(DEFAULT_MEMORY, { profile: { valueOf: [1, 2] } }).ok).toBe(false);
    expect(
      applyMemoryPatch(DEFAULT_MEMORY, { folders: [{ ...folder("a"), constructor: "x" }] }).ok,
    ).toBe(false);
  });
});
