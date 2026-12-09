import { describe, expect, it } from "vitest";
import { createAppIndex, parseStartApps } from "../../src/main/capabilities/app-index";

const sample = JSON.stringify([
  { Name: "Spotify", AppID: "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify" },
  { Name: "Uninstall 7-Zip", AppID: "{x}\\7-Zip\\Uninstall.exe" },
  { Name: "Notepad", AppID: "Microsoft.WindowsNotepad_8wekyb3d8bbwe!App" },
  { Name: "", AppID: "empty" },
  { Name: "Bad", AppID: 5 },
]);

describe("parseStartApps", () => {
  it("keeps real apps and drops uninstallers and broken entries", () => {
    expect(parseStartApps(sample)).toEqual([
      { name: "Spotify", appId: "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify" },
      { name: "Notepad", appId: "Microsoft.WindowsNotepad_8wekyb3d8bbwe!App" },
    ]);
  });

  it("accepts a single app (PowerShell prints an object, not a list)", () => {
    expect(parseStartApps(JSON.stringify({ Name: "Paint", AppID: "paint!App" }))).toEqual([
      { name: "Paint", appId: "paint!App" },
    ]);
  });

  it("returns nothing for output that is not JSON", () => {
    expect(parseStartApps("oops")).toEqual([]);
  });
});

describe("createAppIndex", () => {
  it("loads once and finds apps by name", async () => {
    let loads = 0;
    const index = createAppIndex(() => {
      loads += 1;
      return Promise.resolve(sample);
    });
    expect(await index.find("spotify")).toEqual({
      kind: "one",
      item: { name: "Spotify", appId: "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify" },
    });
    await index.find("notepad");
    expect(loads).toBe(1);
  });

  it("reloads when a name is missing, at most once a minute", async () => {
    let clock = 0;
    let lists = [sample, JSON.stringify([{ Name: "Figma", AppID: "figma!App" }])];
    let loads = 0;
    const index = createAppIndex(
      () => {
        loads += 1;
        return Promise.resolve(lists[Math.min(loads - 1, 1)] ?? "[]");
      },
      () => clock,
    );
    await index.find("spotify");
    expect((await index.find("figma")).kind).toBe("none");
    clock = 61_000;
    expect((await index.find("figma")).kind).toBe("one");
    lists = [];
    expect(loads).toBe(2);
  });

  it("reports the list as unavailable when it cannot be loaded", async () => {
    const index = createAppIndex(() => Promise.reject(new Error("no powershell")));
    expect(await index.find("spotify")).toEqual({ kind: "unavailable" });
  });
});
