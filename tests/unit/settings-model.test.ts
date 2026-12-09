import { describe, expect, it } from "vitest";
import { applySettingsPatch, DEFAULT_SETTINGS, validateSettings } from "../../src/shared/settings";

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
