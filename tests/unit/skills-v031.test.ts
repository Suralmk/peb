import { describe, expect, it } from "vitest";
import type {
  BatteryStatus,
  Capabilities,
  CloseResult,
  NameMatch,
  OpenApp,
} from "../../src/skills/capabilities";
import { batteryStatus } from "../../src/skills/battery-status";
import { brightness } from "../../src/skills/brightness";
import { closeApp } from "../../src/skills/close-app";
import { dateTime, formatDate, formatTime } from "../../src/skills/date-time";
import { runSkill } from "../../src/skills/engine";
import { openSettings } from "../../src/skills/open-settings";
import { SKILLS } from "../../src/skills/registry";
import { screenshot } from "../../src/skills/screenshot";
import { switchToApp } from "../../src/skills/switch-to-app";
import { stubCapabilities } from "../helpers/stub-capabilities";

const TELEGRAM: OpenApp = { name: "Telegram", id: "exe:telegram" };

function fakes(
  o: {
    close?: CloseResult;
    focus?: boolean;
    battery?: BatteryStatus;
    level?: number;
    setOk?: boolean;
  } = {},
) {
  const calls: string[] = [];
  const find = (name: string): NameMatch<OpenApp> | { kind: "unavailable" } =>
    name === "telegram"
      ? { kind: "one", item: TELEGRAM }
      : name === "code"
        ? { kind: "many", names: ["Visual Studio Code", "Cursor"] }
        : name === "broken"
          ? { kind: "unavailable" }
          : { kind: "none" };
  const ctx: Capabilities = {
    ...stubCapabilities(),
    running: {
      find: (name) => Promise.resolve(find(name)),
      close: (app) => {
        calls.push(`close ${app.id}`);
        return Promise.resolve(o.close ?? { closed: 1, stillOpen: 0 });
      },
      focus: (app) => {
        calls.push(`focus ${app.id}`);
        return Promise.resolve(o.focus ?? true);
      },
    },
    power: { battery: () => Promise.resolve(o.battery ?? { kind: "none" }) },
    systemSettings: {
      open: (page) => {
        calls.push(`settings ${page}`);
        return Promise.resolve();
      },
    },
    display: {
      brightness: () => Promise.resolve(o.level),
      setBrightness: (level) => {
        calls.push(`brightness ${String(level)}`);
        return Promise.resolve(o.setOk ?? true);
      },
    },
  };
  return { ctx, calls };
}

describe("close-app", () => {
  it("asks the app to close and says so", async () => {
    const { ctx, calls } = fakes();
    expect(await closeApp.run({ app: "telegram" }, ctx)).toEqual({
      ok: true,
      message: "Closed Telegram.",
    });
    expect(calls).toEqual(["close exe:telegram"]);
  });

  it("is honest when the app is still open, for example asking to save", async () => {
    const { ctx } = fakes({ close: { closed: 0, stillOpen: 1 } });
    expect(await closeApp.run({ app: "telegram" }, ctx)).toEqual({
      ok: false,
      message: "Telegram is still open. It may be asking you something.",
    });
    const some = fakes({ close: { closed: 2, stillOpen: 1 } });
    expect((await closeApp.run({ app: "telegram" }, some.ctx)).message).toBe(
      "Closed some of Telegram's windows. One may be asking you something.",
    );
  });

  it("asks which one, never guesses, and says when nothing is open", async () => {
    const { ctx, calls } = fakes();
    expect((await closeApp.run({ app: "code" }, ctx)).message).toBe(
      "I found a few: Visual Studio Code, Cursor. Which one?",
    );
    expect((await closeApp.run({ app: "Paint" }, ctx)).message).toBe("Paint isn't open.");
    expect((await closeApp.run({ app: "broken" }, ctx)).message).toBe(
      "I couldn't see your open apps right now.",
    );
    expect(calls).toEqual([]);
  });
});

describe("switch-to-app", () => {
  it("brings the app forward", async () => {
    const { ctx, calls } = fakes();
    expect(await switchToApp.run({ app: "telegram" }, ctx)).toEqual({
      ok: true,
      message: "Switched to Telegram.",
    });
    expect(calls).toEqual(["focus exe:telegram"]);
  });

  it("says plainly when it can't", async () => {
    expect((await switchToApp.run({ app: "telegram" }, fakes({ focus: false }).ctx)).message).toBe(
      "I couldn't bring Telegram to the front.",
    );
    expect((await switchToApp.run({ app: "Paint" }, fakes().ctx)).message).toBe(
      "Paint isn't open. Want me to open it?",
    );
  });
});

describe("date-time", () => {
  const at = new Date(2026, 11, 18, 15, 4);

  it("formats the time the way the computer shows it", () => {
    expect(formatTime(at, true)).toBe("3:04 PM");
    expect(formatTime(at, false)).toBe("15:04");
    expect(formatTime(new Date(2026, 0, 1, 0, 30), true)).toBe("12:30 AM");
    expect(formatTime(new Date(2026, 0, 1, 12, 0), true)).toBe("12:00 PM");
    expect(formatDate(at)).toBe("Friday, December 18, 2026");
  });

  it("answers the time, the date, or both", async () => {
    const ctx = { ...stubCapabilities(), clock: { now: () => at, hour12: () => true } };
    expect((await dateTime.run({ part: "time" }, ctx)).message).toBe("It's 3:04 PM.");
    expect((await dateTime.run({ part: "date" }, ctx)).message).toBe(
      "It's Friday, December 18, 2026.",
    );
    expect((await dateTime.run({}, ctx)).message).toBe(
      "It's 3:04 PM on Friday, December 18, 2026.",
    );
  });
});

describe("battery-status", () => {
  const say = async (battery: BatteryStatus) =>
    (await batteryStatus.run({}, fakes({ battery }).ctx)).message;

  it("says the level, charging and time left", async () => {
    expect(await say({ kind: "battery", percent: 76, pluggedIn: true })).toBe(
      "Your battery is at 76% and charging.",
    );
    expect(await say({ kind: "battery", percent: 100, pluggedIn: true })).toBe(
      "Your battery is full.",
    );
    expect(await say({ kind: "battery", percent: 40, pluggedIn: false, minutesLeft: 130 })).toBe(
      "Your battery is at 40%, 2 hours 10 minutes left.",
    );
    expect(await say({ kind: "battery", percent: 40, pluggedIn: false, minutesLeft: 61 })).toBe(
      "Your battery is at 40%, about 1 hour left.",
    );
    expect(await say({ kind: "battery", percent: 9, pluggedIn: false, minutesLeft: 20 })).toBe(
      "Your battery is at 9%, about 20 minutes left. You may want to plug in.",
    );
    expect(await say({ kind: "battery", percent: 50, pluggedIn: false })).toBe(
      "Your battery is at 50%.",
    );
  });

  it("knows when there is no battery or it can't tell", async () => {
    expect(await say({ kind: "none" })).toBe("This computer doesn't have a battery.");
    expect(await say({ kind: "unknown" })).toBe("I couldn't read the battery right now.");
  });
});

describe("open-settings", () => {
  it("opens a page from the fixed list, or Settings itself", async () => {
    const { ctx, calls } = fakes();
    expect((await openSettings.run({ page: "bluetooth" }, ctx)).message).toBe(
      "Opened Bluetooth settings.",
    );
    expect((await openSettings.run({}, ctx)).message).toBe("Opened Settings.");
    expect(calls).toEqual(["settings bluetooth", "settings home"]);
  });

  it("rejects a page that isn't on the list", async () => {
    const { ctx, calls } = fakes();
    const result = await runSkill(
      { skill: "open-settings", params: { page: "ms-settings:anything" } },
      { registry: SKILLS, isEnabled: () => true, ctx },
    );
    expect(result.ok).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe("screenshot", () => {
  it("says where it saved", async () => {
    const one = {
      ...stubCapabilities(),
      screen: { capture: () => Promise.resolve({ files: 1, folder: "Pictures" }) },
    };
    expect((await screenshot.run({}, one)).message).toBe("Saved a screenshot in Pictures.");
    const two = {
      ...stubCapabilities(),
      screen: { capture: () => Promise.resolve({ files: 2, folder: "Pictures" }) },
    };
    expect((await screenshot.run({}, two)).message).toBe(
      "Saved 2 screenshots, one for each screen, in Pictures.",
    );
    expect(await screenshot.run({}, stubCapabilities())).toEqual({
      ok: false,
      message: "I couldn't take a screenshot.",
    });
  });
});

describe("brightness", () => {
  it("sets a level", async () => {
    const { ctx, calls } = fakes();
    expect((await brightness.run({ level: 50 }, ctx)).message).toBe("Brightness set to 50%.");
    expect(calls).toEqual(["brightness 50"]);
  });

  it("steps up or down from the current level, within 0 to 100", async () => {
    const up = fakes({ level: 95 });
    expect((await brightness.run({ change: "up" }, up.ctx)).message).toBe(
      "Brightness set to 100%.",
    );
    const down = fakes({ level: 40 });
    await brightness.run({ change: "down" }, down.ctx);
    expect(down.calls).toEqual(["brightness 30"]);
  });

  it("says when this screen can't change, and needs exactly one of level or change", async () => {
    const message = "I can only change the brightness of a built-in screen, like a laptop's.";
    expect((await brightness.run({ change: "up" }, fakes().ctx)).message).toBe(message);
    expect((await brightness.run({ level: 10 }, fakes({ setOk: false }).ctx)).message).toBe(
      message,
    );
    const both = fakes({ level: 50 });
    expect((await brightness.run({}, both.ctx)).ok).toBe(false);
    expect((await brightness.run({ level: 10, change: "up" }, both.ctx)).ok).toBe(false);
    expect(both.calls).toEqual([]);
  });

  it("rejects a level outside 0 to 100", async () => {
    const { ctx, calls } = fakes();
    const result = await runSkill(
      { skill: "brightness", params: { level: 150 } },
      { registry: SKILLS, isEnabled: () => true, ctx },
    );
    expect(result.ok).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe("registry (v0.3.1)", () => {
  it("has every v0.3.1 skill once, each in its group", () => {
    const groups = Object.fromEntries(SKILLS.map((s) => [s.name, s.group]));
    expect(groups).toMatchObject({
      "close-app": "open-apps",
      "switch-to-app": "media-windows",
      "date-time": "system-controls",
      "battery-status": "system-controls",
      "open-settings": "system-controls",
      screenshot: "system-controls",
      brightness: "system-controls",
    });
    expect(new Set(SKILLS.map((s) => s.name)).size).toBe(SKILLS.length);
  });
});
