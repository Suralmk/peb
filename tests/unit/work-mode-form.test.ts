import { describe, expect, it } from "vitest";
import { describeMode, parseModeForm } from "../../src/app/work-mode-form";

describe("parseModeForm", () => {
  it("splits comma lists and trims everything", () => {
    expect(parseModeForm(" Work ", "VS Code, Slack,, ", "portfolio")).toEqual({
      ok: true,
      value: { name: "Work", apps: ["VS Code", "Slack"], folders: ["portfolio"] },
    });
  });

  it("needs a name and at least one app or folder", () => {
    expect(parseModeForm("", "Slack", "").ok).toBe(false);
    expect(parseModeForm("Work", " , ", "").ok).toBe(false);
  });

  it("drops a trailing 'mode' from the name, so 'Study mode' is 'Study'", () => {
    const parsed = parseModeForm("Study mode", "", "Documents");
    expect(parsed.ok && parsed.value.name).toBe("Study");
  });
});

describe("describeMode", () => {
  it("lists apps then folders", () => {
    expect(describeMode({ name: "W", apps: ["Slack"], folders: ["portfolio"] })).toBe(
      "Slack · portfolio",
    );
  });
});
