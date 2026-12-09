import { describe, expect, it } from "vitest";
import { toWebUrl } from "../../src/main/capabilities/links";

describe("toWebUrl", () => {
  it("keeps http and https links", () => {
    expect(toWebUrl("https://github.com/Suralmk/peb")).toEqual({
      ok: true,
      value: "https://github.com/Suralmk/peb",
    });
    expect(toWebUrl("http://localhost:3000/").ok).toBe(true);
  });

  it("adds https to a bare domain", () => {
    expect(toWebUrl("github.com")).toEqual({ ok: true, value: "https://github.com/" });
  });

  it("refuses other schemes", () => {
    for (const bad of [
      "javascript:alert(1)",
      "file:///C:/Windows",
      "ms-settings:privacy",
      "ftp://x.org",
    ]) {
      expect(toWebUrl(bad).ok).toBe(false);
    }
  });

  it("refuses text that is not a link", () => {
    expect(toWebUrl("open my files").ok).toBe(false);
    expect(toWebUrl("").ok).toBe(false);
    expect(toWebUrl(`https://x.org/${"a".repeat(2001)}`).ok).toBe(false);
  });
});
