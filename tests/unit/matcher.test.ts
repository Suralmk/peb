import { describe, expect, it } from "vitest";
import { matchPhrase } from "../../src/skills/matcher";

const folders = ["portfolio", "Downloads", "Documents", "my notes"];
const m = (text: string) => matchPhrase(text, folders);

describe("matchPhrase", () => {
  it("opens apps", () => {
    expect(m("open spotify")).toEqual({ skill: "open-app", params: { app: "spotify" } });
    expect(m("Launch Visual Studio Code")).toEqual({
      skill: "open-app",
      params: { app: "Visual Studio Code" },
    });
    expect(m("start notepad.")).toEqual({ skill: "open-app", params: { app: "notepad" } });
  });

  it("opens folders it knows by name", () => {
    expect(m("open downloads")).toEqual({ skill: "open-folder", params: { folder: "downloads" } });
    expect(m("Open my portfolio")).toEqual({
      skill: "open-folder",
      params: { folder: "portfolio" },
    });
    expect(m("open my notes")).toEqual({ skill: "open-folder", params: { folder: "my notes" } });
  });

  it("opens anything called a folder as a folder", () => {
    expect(m("open the taxes folder")).toEqual({
      skill: "open-folder",
      params: { folder: "taxes" },
    });
  });

  it("opens folders in an editor", () => {
    expect(m("Open my portfolio in VS Code")).toEqual({
      skill: "open-folder-in-editor",
      params: { folder: "portfolio", editor: "vscode" },
    });
    expect(m("open downloads in cursor")).toEqual({
      skill: "open-folder-in-editor",
      params: { folder: "downloads", editor: "cursor" },
    });
    expect(m("open the portfolio project in my editor")).toEqual({
      skill: "open-folder-in-editor",
      params: { folder: "portfolio" },
    });
  });

  it("opens links", () => {
    expect(m("open github.com")).toEqual({ skill: "open-link", params: { url: "github.com" } });
    expect(m("go to https://example.org/a?b=c")).toEqual({
      skill: "open-link",
      params: { url: "https://example.org/a?b=c" },
    });
  });

  it("treats names with a dot as apps unless they look like a web address", () => {
    expect(m("open Paint.NET")).toEqual({ skill: "open-app", params: { app: "Paint.NET" } });
    expect(m("open node.js")).toEqual({ skill: "open-app", params: { app: "node.js" } });
    expect(m("open notes.txt")).toEqual({ skill: "open-app", params: { app: "notes.txt" } });
    expect(m("open www.example.xyz")).toEqual({
      skill: "open-link",
      params: { url: "www.example.xyz" },
    });
    expect(m("open news.bbc.co.uk")).toEqual({
      skill: "open-link",
      params: { url: "news.bbc.co.uk" },
    });
  });

  it("searches", () => {
    expect(m("search YouTube for lo-fi beats")).toEqual({
      skill: "web-search",
      params: { query: "lo-fi beats", site: "youtube" },
    });
    expect(m("search for the weather")).toEqual({
      skill: "web-search",
      params: { query: "the weather" },
    });
    expect(m("google best pizza near me")).toEqual({
      skill: "web-search",
      params: { query: "best pizza near me" },
    });
    expect(m("search electron on github")).toEqual({
      skill: "web-search",
      params: { query: "electron", site: "github" },
    });
  });

  it("ignores Hey Peb, please and punctuation around the request", () => {
    expect(m("Hey Peb, please open Spotify!")).toEqual({
      skill: "open-app",
      params: { app: "Spotify" },
    });
  });

  it("keeps odd characters as plain text for the skill to check", () => {
    const odd = String.raw`calc & del C:\Windows "x" | %PATH%`;
    expect(m(`open ${odd}`)).toEqual({ skill: "open-app", params: { app: odd } });
  });

  it("returns nothing for text it doesn't understand", () => {
    expect(m("what's the time")).toBeUndefined();
    expect(m("open")).toBeUndefined();
    expect(m("")).toBeUndefined();
  });
});
