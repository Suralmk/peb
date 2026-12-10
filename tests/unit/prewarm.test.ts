import { describe, expect, it } from "vitest";
import { prewarm, prewarmUrls } from "../../src/main/prewarm";

describe("prewarm", () => {
  it("warms the chosen cloud brain and voice, nothing for local ones", () => {
    expect(prewarmUrls("gemini", "deepgram")).toEqual([
      "https://generativelanguage.googleapis.com/",
      "https://api.deepgram.com/",
    ]);
    expect(prewarmUrls("ollama", "piper-local")).toEqual([]);
    expect(prewarmUrls("openai", "off")).toEqual(["https://api.openai.com/"]);
  });

  it("sends an empty HEAD request and ignores failures", async () => {
    const seen: { url: string; init: RequestInit | undefined }[] = [];
    prewarm(
      (url, init) => {
        seen.push({ url: url as string, init });
        return Promise.reject(new Error("offline"));
      },
      ["https://api.deepgram.com/"],
    );
    await Promise.resolve();
    expect(seen).toHaveLength(1);
    expect(seen[0]?.init?.method).toBe("HEAD");
    expect(seen[0]?.init?.body).toBeUndefined();
    expect(seen[0]?.init?.headers).toBeUndefined();
  });
});
