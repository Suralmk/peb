import { describe, expect, it } from "vitest";
import { matchName } from "../../src/main/capabilities/match-name";

const apps = [
  "Word",
  "WordPad",
  "Spotify",
  "Visual Studio Code",
  "Microsoft Edge",
  "Snipping Tool",
];
const find = (q: string) => matchName(apps, (a) => a, q);

describe("matchName", () => {
  it("prefers an exact name, ignoring case and extra spaces", () => {
    expect(find("word")).toEqual({ kind: "one", item: "Word" });
    expect(find("  spotify ")).toEqual({ kind: "one", item: "Spotify" });
  });

  it("takes the single name that starts with the words", () => {
    expect(find("visual studio")).toEqual({ kind: "one", item: "Visual Studio Code" });
  });

  it("takes the single name that contains the words", () => {
    expect(find("edge")).toEqual({ kind: "one", item: "Microsoft Edge" });
  });

  it("asks when several names fit", () => {
    expect(find("wor")).toEqual({ kind: "many", names: ["Word", "WordPad"] });
  });

  it("finds nothing for an unknown name or empty text", () => {
    expect(find("photoshop")).toEqual({ kind: "none" });
    expect(find("   ")).toEqual({ kind: "none" });
  });

  it("lists at most five candidates", () => {
    const many = Array.from({ length: 9 }, (_, i) => `Tool ${String(i)}`);
    const result = matchName(many, (a) => a, "tool");
    expect(result.kind === "many" && result.names.length).toBe(5);
  });

  it("treats two entries with the same name as one", () => {
    expect(matchName(["Paint", "Paint"], (a) => a, "paint")).toEqual({
      kind: "one",
      item: "Paint",
    });
  });
});
