import { describe, expect, it } from "vitest";
import type { AppEntry, Capabilities, EditorId, FolderLookup } from "../../src/skills/capabilities";
import type { Editor, NamedFolder } from "../../src/shared/memory";
import { openApp } from "../../src/skills/open-app";
import { openFolder } from "../../src/skills/open-folder";
import { openFolderInEditor } from "../../src/skills/open-folder-in-editor";
import { openLink } from "../../src/skills/open-link";
import { searchUrl, webSearch } from "../../src/skills/web-search";
import { SKILLS } from "../../src/skills/registry";
import { SKILL_GROUP_IDS } from "../../src/shared/skills-catalog";
import { stubCapabilities } from "../helpers/stub-capabilities";

const SPOTIFY: AppEntry = { name: "Spotify", appId: "Spotify!App" };
const PORTFOLIO: NamedFolder = { name: "portfolio", path: "D:/projects/portfolio" };

function fakes(o: { folder?: FolderLookup; editor?: Editor; installed?: boolean } = {}) {
  const calls: string[] = [];
  const ctx: Capabilities = {
    ...stubCapabilities(),
    apps: {
      find: (name) =>
        Promise.resolve(
          name === "spotify"
            ? { kind: "one", item: SPOTIFY }
            : name === "word"
              ? { kind: "many", names: ["Word", "WordPad"] }
              : name === "broken"
                ? { kind: "unavailable" }
                : { kind: "none" },
        ),
      launch: (app) => {
        calls.push(`launch ${app.appId}`);
        return Promise.resolve();
      },
    },
    folders: {
      find: () => Promise.resolve(o.folder ?? { kind: "one", item: PORTFOLIO }),
      open: (f) => {
        calls.push(`open ${f.path}`);
        return Promise.resolve();
      },
    },
    editors: {
      preferred: () => o.editor ?? "vscode",
      open: (editor: EditorId, f) => {
        calls.push(`${editor} ${f.path}`);
        return Promise.resolve(o.installed ?? true);
      },
    },
    links: {
      open: (url) => {
        calls.push(`link ${url}`);
        return Promise.resolve();
      },
    },
  };
  return { ctx, calls };
}

describe("open-app", () => {
  it("opens the one app that matches", async () => {
    const { ctx, calls } = fakes();
    expect(await openApp.run({ app: "spotify" }, ctx)).toEqual({
      ok: true,
      message: "Opened Spotify.",
    });
    expect(calls).toEqual(["launch Spotify!App"]);
  });

  it("asks when several apps match, and opens nothing", async () => {
    const { ctx, calls } = fakes();
    expect(await openApp.run({ app: "word" }, ctx)).toEqual({
      ok: false,
      message: "I found a few: Word, WordPad. Which one?",
    });
    expect(calls).toEqual([]);
  });

  it("says plainly when nothing matches or the list is unavailable", async () => {
    const { ctx } = fakes();
    expect((await openApp.run({ app: "photoshop" }, ctx)).message).toBe(
      "I couldn't find an app called photoshop.",
    );
    expect((await openApp.run({ app: "broken" }, ctx)).message).toBe(
      "I couldn't list your apps right now.",
    );
  });

  it("rejects an app name that is too long", () => {
    expect(openApp.params.parse({ app: "x".repeat(81) }).ok).toBe(false);
  });
});

describe("open-folder", () => {
  it("opens the folder", async () => {
    const { ctx, calls } = fakes();
    expect(await openFolder.run({ folder: "portfolio" }, ctx)).toEqual({
      ok: true,
      message: "Opened portfolio.",
    });
    expect(calls).toEqual(["open D:/projects/portfolio"]);
  });

  it.each([
    [{ kind: "none" }, "I couldn't find a folder called taxes. You can add it in Memory."],
    [{ kind: "many", names: ["code", "codex"] }, "I found a few: code, codex. Which one?"],
    [{ kind: "not-allowed", name: "taxes" }, "I can't open taxes. It's outside your folders."],
    [{ kind: "missing", name: "taxes" }, "taxes isn't there anymore."],
  ] as const)("explains a folder it can't open", async (folder, message) => {
    const { ctx, calls } = fakes({ folder });
    expect(await openFolder.run({ folder: "taxes" }, ctx)).toEqual({ ok: false, message });
    expect(calls).toEqual([]);
  });
});

describe("open-folder-in-editor", () => {
  it("opens the folder in the user's editor", async () => {
    const { ctx, calls } = fakes();
    expect(await openFolderInEditor.run({ folder: "portfolio" }, ctx)).toEqual({
      ok: true,
      message: "Opened portfolio in VS Code.",
    });
    expect(calls).toEqual(["vscode D:/projects/portfolio"]);
  });

  it("uses the editor named in the request", async () => {
    const { ctx, calls } = fakes();
    await openFolderInEditor.run({ folder: "portfolio", editor: "cursor" }, ctx);
    expect(calls).toEqual(["cursor D:/projects/portfolio"]);
  });

  it("explains when no editor is chosen, JetBrains, or not installed", async () => {
    expect(
      (await openFolderInEditor.run({ folder: "p" }, fakes({ editor: "none" }).ctx)).message,
    ).toBe("Pick a code editor in Memory first.");
    expect(
      (await openFolderInEditor.run({ folder: "p" }, fakes({ editor: "jetbrains" }).ctx)).message,
    ).toBe("I can't open folders in JetBrains yet.");
    expect(
      (await openFolderInEditor.run({ folder: "p" }, fakes({ installed: false }).ctx)).message,
    ).toBe("I couldn't find VS Code on this computer.");
  });

  it("only accepts editors it can start", () => {
    expect(openFolderInEditor.params.parse({ folder: "p", editor: "notepad" }).ok).toBe(false);
  });
});

describe("open-link", () => {
  it("opens a web link", async () => {
    const { ctx, calls } = fakes();
    expect(await openLink.run({ url: "github.com/Suralmk/peb" }, ctx)).toEqual({
      ok: true,
      message: "Opened github.com.",
    });
    expect(calls).toEqual(["link https://github.com/Suralmk/peb"]);
  });

  it("refuses anything that is not a web link", async () => {
    const { ctx, calls } = fakes();
    expect((await openLink.run({ url: "file:///C:/Windows/System32" }, ctx)).ok).toBe(false);
    expect((await openLink.run({ url: "javascript:alert(1)" }, ctx)).ok).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe("web-search", () => {
  it("searches Google by default", async () => {
    const { ctx, calls } = fakes();
    expect(await webSearch.run({ query: "weather" }, ctx)).toEqual({
      ok: true,
      message: "Searched Google for weather.",
    });
    expect(calls).toEqual(["link https://www.google.com/search?q=weather"]);
  });

  it("escapes the query so it can't change the address", () => {
    expect(searchUrl("youtube", "lo-fi & chill #1 /?x=y")).toBe(
      "https://www.youtube.com/results?search_query=lo-fi%20%26%20chill%20%231%20%2F%3Fx%3Dy",
    );
  });

  it("only searches the fixed sites", () => {
    expect(webSearch.params.parse({ query: "x", site: "evil.com" }).ok).toBe(false);
  });
});

describe("registry", () => {
  it("has unique kebab-case names in known groups, each with a description and examples", () => {
    const names = SKILLS.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    for (const skill of SKILLS) {
      expect(skill.name).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(SKILL_GROUP_IDS).toContain(skill.group);
      expect(skill.description.length).toBeGreaterThan(10);
      expect(skill.examples.length).toBeGreaterThan(0);
    }
  });
});
