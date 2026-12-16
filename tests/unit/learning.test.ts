import { describe, expect, it } from "vitest";
import { createLearner, MAX_LEARNED, normalizePhrase } from "../../src/memory/learning";
import {
  DEFAULT_MEMORY,
  upgradeMemory,
  validateMemory,
  type LearnedItem,
} from "../../src/shared/memory";

const SPOTIFY = { skill: "open-app", params: { app: "Spotify" } };
const DOWNLOADS = { skill: "open-folder", params: { folder: "Downloads" } };

function harness(o: { learn?: boolean; learned?: LearnedItem[] } = {}) {
  let learned: LearnedItem[] = o.learned ?? [];
  let enabled = o.learn ?? true;
  const learner = createLearner({
    learned: () => learned,
    save: (next) => {
      learned = next;
    },
    enabled: () => enabled,
  });
  return {
    learner,
    learned: () => learned,
    setEnabled: (v: boolean) => {
      enabled = v;
    },
  };
}

describe("normalizePhrase", () => {
  it("ignores case, punctuation and extra spaces", () => {
    expect(normalizePhrase("  Play   MUSIC, please! ")).toBe("play music please");
    expect(normalizePhrase("Öffne Musik")).toBe("öffne musik");
  });
});

describe("createLearner", () => {
  it("learns a sentence the second time it leads to the same request", () => {
    const h = harness();
    h.learner.record("Play music", SPOTIFY, "Opened Spotify.");
    expect(h.learned()).toEqual([]);
    h.learner.record("play music!", SPOTIFY, "Opened Spotify.");
    expect(h.learned()).toEqual([
      { label: "play music", value: "Opened Spotify.", request: SPOTIFY },
    ]);
  });

  it("starts counting again when the same sentence leads somewhere else", () => {
    const h = harness();
    h.learner.record("open it", SPOTIFY, "Opened Spotify.");
    h.learner.record("open it", DOWNLOADS, "Opened Downloads.");
    expect(h.learned()).toEqual([]);
    h.learner.record("open it", DOWNLOADS, "Opened Downloads.");
    expect(h.learned()[0]?.request).toEqual(DOWNLOADS);
  });

  it("recalls a learned sentence however it is written", () => {
    const h = harness({
      learned: [{ label: "play music", value: "Opened Spotify.", request: SPOTIFY }],
    });
    expect(h.learner.recall("Play music.")).toEqual(SPOTIFY);
    expect(h.learner.recall("play some music")).toBeUndefined();
  });

  it("does nothing while Keep learning is off: no learning, no shortcuts", () => {
    const h = harness({
      learn: false,
      learned: [{ label: "play music", value: "Opened Spotify.", request: SPOTIFY }],
    });
    expect(h.learner.recall("play music")).toBeUndefined();
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    expect(h.learned()).toHaveLength(1);
  });

  it("forgets the count when learning is switched off in between", () => {
    const h = harness();
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    h.setEnabled(false);
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    h.setEnabled(true);
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    expect(h.learned()).toEqual([]);
  });

  it("does not learn a sentence twice, and items without a request are never recalled", () => {
    const h = harness({ learned: [{ label: "play music", value: "Likes lo-fi" }] });
    expect(h.learner.recall("play music")).toBeUndefined();
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    expect(h.learned().filter((i) => i.label === "open downloads")).toHaveLength(1);
  });

  it("keeps at most 100 shortcuts, dropping the oldest", () => {
    const full: LearnedItem[] = Array.from({ length: MAX_LEARNED }, (_, i) => ({
      label: `phrase ${String(i)}`,
      value: "x",
      request: SPOTIFY,
    }));
    const h = harness({ learned: full });
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    h.learner.record("open downloads", DOWNLOADS, "Opened Downloads.");
    expect(h.learned()).toHaveLength(MAX_LEARNED);
    expect(h.learned()[0]?.label).toBe("phrase 1");
    expect(h.learned().at(-1)?.label).toBe("open downloads");
  });

  it("only learns what memory can hold: long sentences are skipped", () => {
    const h = harness();
    const long = "open ".repeat(20);
    h.learner.record(long, SPOTIFY, "Opened Spotify.");
    h.learner.record(long, SPOTIFY, "Opened Spotify.");
    expect(h.learned()).toEqual([]);
  });
});

describe("memory with learned shortcuts", () => {
  it("accepts learned items with or without a request", () => {
    const memory = {
      ...DEFAULT_MEMORY,
      learned: [
        { label: "play music", value: "Opened Spotify.", request: SPOTIFY },
        { label: "likes", value: "lo-fi" },
      ],
    };
    expect(validateMemory(memory).ok).toBe(true);
  });

  it("refuses a malformed or oversized request", () => {
    const bad = (request: unknown) =>
      validateMemory({ ...DEFAULT_MEMORY, learned: [{ label: "x", value: "y", request }] }).ok;
    expect(bad({ skill: "open-app" })).toBe(false);
    expect(bad({ skill: "", params: {} })).toBe(false);
    expect(bad({ skill: "open-app", params: [] })).toBe(false);
    expect(bad({ skill: "open-app", params: { app: "x".repeat(2000) } })).toBe(false);
    expect(bad("open-app")).toBe(false);
  });
});

describe("work modes in memory", () => {
  const work = { name: "Work", apps: ["VS Code", "Slack"], folders: ["portfolio"] };

  it("loads memory saved before work modes existed, keeping everything in it", () => {
    const old = {
      profile: { name: "Sam", editor: "vscode", browser: "System default" },
      folders: [{ name: "portfolio", path: "D:/portfolio" }],
      learned: [],
    };
    const loaded = validateMemory(upgradeMemory(old));
    expect(loaded.ok && loaded.value.modes).toEqual([]);
    expect(loaded.ok && loaded.value.notes).toEqual([]);
    expect(loaded.ok && loaded.value.profile.about).toBe("");
    expect(loaded.ok && loaded.value.profile.name).toBe("Sam");
    expect(validateMemory(old).ok).toBe(false);
  });

  it("accepts work modes and refuses duplicates, empty modes and too many items", () => {
    const check = (modes: unknown) => validateMemory({ ...DEFAULT_MEMORY, modes }).ok;
    expect(check([work])).toBe(true);
    expect(check([work, { ...work, name: "work" }])).toBe(false);
    expect(check([{ name: "Empty", apps: [], folders: [] }])).toBe(false);
    expect(check([{ ...work, apps: Array.from({ length: 11 }, () => "x") }])).toBe(false);
    expect(check([{ ...work, extra: 1 }])).toBe(false);
  });
});
