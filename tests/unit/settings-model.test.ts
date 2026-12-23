import { describe, expect, it } from "vitest";
import {
  applySettingsPatch,
  DEFAULT_SETTINGS,
  earsPatch,
  validateSettings,
} from "../../src/shared/settings";

describe("validateSettings", () => {
  it("accepts the defaults", () => {
    expect(validateSettings(DEFAULT_SETTINGS).ok).toBe(true);
  });

  it("rejects an unknown brain provider", () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, brain: "gpt" }).ok).toBe(false);
  });

  it("rejects an unknown orb size", () => {
    expect(
      validateSettings({ ...DEFAULT_SETTINGS, orb: { ...DEFAULT_SETTINGS.orb, size: "huge" } }).ok,
    ).toBe(false);
  });

  it("rejects an empty or too long wake word", () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, wakeWord: "" }).ok).toBe(false);
    expect(validateSettings({ ...DEFAULT_SETTINGS, wakeWord: "x".repeat(41) }).ok).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, extra: true }).ok).toBe(false);
  });

  it("rejects a skills map with a missing group", () => {
    const skills: Record<string, boolean> = { ...DEFAULT_SETTINGS.skills };
    delete skills["open-apps"];
    expect(validateSettings({ ...DEFAULT_SETTINGS, skills }).ok).toBe(false);
  });
});

describe("applySettingsPatch", () => {
  it("changes one orb field and keeps the others", () => {
    const result = applySettingsPatch(DEFAULT_SETTINGS, { orb: { size: "large" } });
    expect(result.ok && result.value.orb).toEqual({ ...DEFAULT_SETTINGS.orb, size: "large" });
  });

  it("changes one skill and keeps the others", () => {
    const result = applySettingsPatch(DEFAULT_SETTINGS, { skills: { "find-files": false } });
    expect(result.ok && result.value.skills["find-files"]).toBe(false);
    expect(result.ok && result.value.skills["open-apps"]).toBe(true);
  });

  it("rejects a setup step out of range", () => {
    expect(applySettingsPatch(DEFAULT_SETTINGS, { setup: { step: 7 } }).ok).toBe(false);
  });

  it("rejects a patch that is not an object", () => {
    expect(applySettingsPatch(DEFAULT_SETTINGS, "orb").ok).toBe(false);
  });
});

describe("Hasab settings", () => {
  it("changes the language and keeps the speaker", () => {
    const result = applySettingsPatch(DEFAULT_SETTINGS, { hasab: { language: "amh" } });
    expect(result.ok && result.value.hasab).toEqual({ language: "amh", speaker: "Selam" });
  });

  it("refuses an unknown language or speaker", () => {
    expect(applySettingsPatch(DEFAULT_SETTINGS, { hasab: { language: "xx" } }).ok).toBe(false);
    expect(applySettingsPatch(DEFAULT_SETTINGS, { hasab: { speaker: "Bob" } }).ok).toBe(false);
  });

  it("choosing Hasab ears turns Keep listening off, once", () => {
    expect(earsPatch("deepgram", "hasab")).toEqual({ ears: "hasab", followUp: false });
    expect(earsPatch("hasab", "hasab")).toEqual({ ears: "hasab" });
    expect(earsPatch("hasab", "deepgram")).toEqual({ ears: "deepgram" });
  });
});

describe("keys that exist on every object", () => {
  it("rejects constructor, toString and __proto__ at the top level", () => {
    expect(applySettingsPatch(DEFAULT_SETTINGS, { constructor: "x" }).ok).toBe(false);
    expect(applySettingsPatch(DEFAULT_SETTINGS, { toString: "x" }).ok).toBe(false);
    expect(applySettingsPatch(DEFAULT_SETTINGS, JSON.parse('{"__proto__":{"a":1}}')).ok).toBe(
      false,
    );
  });

  it("rejects them inside nested objects", () => {
    expect(applySettingsPatch(DEFAULT_SETTINGS, { orb: { toString: "x" } }).ok).toBe(false);
    expect(
      applySettingsPatch(DEFAULT_SETTINGS, { skills: JSON.parse('{"__proto__":true}') as unknown })
        .ok,
    ).toBe(false);
  });
});
