import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createBrightness } from "../../src/main/os/brightness";
import { parsePowerStatus } from "../../src/main/os/power";
import { saveScreenshots, screenshotName } from "../../src/main/capabilities/screenshot";
import { SETTINGS_URIS } from "../../src/main/capabilities/settings-pages";
import { SETTINGS_PAGE_IDS } from "../../src/skills/capabilities";

function status(o: { ac: number; flag: number; percent: number; seconds: number }): Buffer {
  const b = Buffer.alloc(12);
  b.writeUInt8(o.ac, 0);
  b.writeUInt8(o.flag, 1);
  b.writeUInt8(o.percent, 2);
  b.writeUInt32LE(o.seconds, 4);
  return b;
}

describe("power status", () => {
  it("reads level, plug and time left", () => {
    expect(parsePowerStatus(status({ ac: 0, flag: 0, percent: 40, seconds: 3600 }))).toEqual({
      kind: "battery",
      percent: 40,
      pluggedIn: false,
      minutesLeft: 60,
    });
    expect(parsePowerStatus(status({ ac: 1, flag: 8, percent: 70, seconds: 0xffffffff }))).toEqual({
      kind: "battery",
      percent: 70,
      pluggedIn: true,
    });
  });

  it("knows a desktop without a battery and an unknown reading", () => {
    expect(parsePowerStatus(status({ ac: 1, flag: 128, percent: 255, seconds: 0 }))).toEqual({
      kind: "none",
    });
    expect(parsePowerStatus(status({ ac: 255, flag: 255, percent: 255, seconds: 0 }))).toEqual({
      kind: "unknown",
    });
  });
});

describe("brightness through WMI", () => {
  it("passes the level only as a checked environment value, never in the script", async () => {
    const runs: { script: string; env: Record<string, string> }[] = [];
    const b = createBrightness((script, env) => {
      runs.push({ script, env });
      return Promise.resolve("");
    });
    expect(await b.setBrightness(40)).toBe(true);
    expect(runs[0]?.env).toEqual({ PEB_BRIGHTNESS: "40" });
    expect(runs[0]?.script).not.toContain("40");
    expect(await b.setBrightness(101)).toBe(false);
    expect(await b.setBrightness(2.5)).toBe(false);
    expect(runs).toHaveLength(1);
  });

  it("reads the level, or nothing on screens without the control", async () => {
    expect(await createBrightness(() => Promise.resolve("65")).brightness()).toBe(65);
    expect(await createBrightness(() => Promise.resolve(undefined)).brightness()).toBeUndefined();
    expect(await createBrightness(() => Promise.resolve("")).brightness()).toBeUndefined();
  });
});

describe("settings pages", () => {
  it("has a fixed ms-settings address for every page", () => {
    for (const page of SETTINGS_PAGE_IDS) expect(SETTINGS_URIS[page]).toMatch(/^ms-settings:/);
  });
});

describe("screenshots", () => {
  const at = new Date(2026, 11, 18, 9, 5, 7);

  it("names files by date and time, numbered for several screens", () => {
    expect(screenshotName(at, 0, 1)).toBe("Peb 2026-12-18 09-05-07.png");
    expect(screenshotName(at, 1, 2)).toBe("Peb 2026-12-18 09-05-07 (2).png");
  });

  it("hides the orb while capturing and saves each screen", async () => {
    const pictures = await mkdtemp(join(tmpdir(), "peb-shot-"));
    const orb: boolean[] = [];
    const saved = await saveScreenshots({
      pictures,
      now: at,
      hideOrb: (hidden) => orb.push(hidden),
      sleep: () => Promise.resolve(),
      capture: () =>
        Promise.resolve([
          { empty: false, png: () => Buffer.from("one") },
          { empty: true, png: () => Buffer.from("") },
        ]),
    });
    expect(saved).toEqual({ files: 1, folder: "your Screenshots folder in Pictures" });
    expect(orb).toEqual([true, false]);
    const files = await readdir(join(pictures, "Screenshots"));
    expect(files).toEqual(["Peb 2026-12-18 09-05-07.png"]);
    expect(await readFile(join(pictures, "Screenshots", files[0] ?? ""), "utf8")).toBe("one");
  });

  it("brings the orb back even when capturing fails", async () => {
    const orb: boolean[] = [];
    const saved = await saveScreenshots({
      pictures: tmpdir(),
      now: at,
      hideOrb: (hidden) => orb.push(hidden),
      sleep: () => Promise.resolve(),
      capture: () => Promise.reject(new Error("no screen")),
    });
    expect(saved).toBeUndefined();
    expect(orb).toEqual([true, false]);
  });
});
