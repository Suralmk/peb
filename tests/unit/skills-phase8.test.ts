import { describe, expect, it } from "vitest";
import type { Capabilities, FileEntry } from "../../src/skills/capabilities";
import type { WorkMode } from "../../src/shared/memory";
import { cancelTimers } from "../../src/skills/cancel-timers";
import { changeVolume } from "../../src/skills/change-volume";
import { findFile } from "../../src/skills/find-file";
import { lockComputer } from "../../src/skills/lock-computer";
import { mediaControl } from "../../src/skills/media-control";
import { SKILLS } from "../../src/skills/registry";
import { setTimer } from "../../src/skills/set-timer";
import { setVolume } from "../../src/skills/set-volume";
import { startWorkMode } from "../../src/skills/start-work-mode";
import { windowControl } from "../../src/skills/window-control";
import { runSkill } from "../../src/skills/engine";
import { stubCapabilities } from "../helpers/stub-capabilities";

const CV: FileEntry = { name: "CV.pdf", path: "C:/Users/me/Documents/CV.pdf" };
const WORK: WorkMode = { name: "Work", apps: ["VS Code", "Slack"], folders: ["portfolio"] };

function fakes(over: Partial<Capabilities> = {}) {
  const calls: string[] = [];
  const base = stubCapabilities();
  const ctx: Capabilities = {
    ...base,
    keys: {
      volume: (direction, steps) => {
        calls.push(`volume ${direction} ${String(steps)}`);
        return Promise.resolve();
      },
      mute: () => {
        calls.push("mute");
        return Promise.resolve();
      },
      media: (action) => {
        calls.push(`media ${action}`);
        return Promise.resolve();
      },
    },
    windows: {
      arrange: (action) => {
        calls.push(`window ${action}`);
        return Promise.resolve(true);
      },
    },
    session: {
      lock: () => {
        calls.push("lock");
        return Promise.resolve();
      },
    },
    files: {
      find: (name) =>
        Promise.resolve(
          name === "cv"
            ? { kind: "one", item: CV }
            : name === "notes"
              ? { kind: "many", names: ["notes.txt", "notes-old.txt", "Notes.docx"] }
              : name === "broken"
                ? { kind: "unavailable" }
                : { kind: "none" },
        ),
      show: (file) => {
        calls.push(`show ${file.path}`);
        return Promise.resolve();
      },
    },
    timers: {
      start: (minutes, label) => {
        calls.push(`timer ${String(minutes)} "${label}"`);
        return Promise.resolve({ label, endsAt: 0 });
      },
      cancelAll: () => Promise.resolve(2),
    },
    modes: {
      find: (name) =>
        name.toLowerCase() === "work" ? { kind: "one", item: WORK } : { kind: "none" },
    },
    apps: {
      find: (name) =>
        Promise.resolve(
          name === "Slack"
            ? { kind: "none" }
            : { kind: "one", item: { name, appId: `id-${name}` } },
        ),
      launch: (app) => {
        calls.push(`launch ${app.name}`);
        return Promise.resolve();
      },
    },
    folders: {
      find: (name) => Promise.resolve({ kind: "one", item: { name, path: `D:/${name}` } }),
      open: (folder) => {
        calls.push(`open ${folder.path}`);
        return Promise.resolve();
      },
    },
    ...over,
  };
  return { ctx, calls };
}

const run = (request: unknown, ctx: Capabilities) =>
  runSkill(request, { registry: SKILLS, isEnabled: () => true, ctx });

describe("set-volume", () => {
  it("goes down to zero, then up in 2 % steps", async () => {
    const { ctx, calls } = fakes();
    expect(await setVolume.run({ level: 30 }, ctx)).toEqual({
      ok: true,
      message: "Volume set to 30.",
    });
    expect(calls).toEqual(["volume down 50", "volume up 15"]);
  });

  it("zero only goes down", async () => {
    const { ctx, calls } = fakes();
    await setVolume.run({ level: 0 }, ctx);
    expect(calls).toEqual(["volume down 50"]);
  });

  it("refuses levels outside 0 to 100 through the engine", async () => {
    const { ctx, calls } = fakes();
    expect((await run({ skill: "set-volume", params: { level: 150 } }, ctx)).ok).toBe(false);
    expect((await run({ skill: "set-volume", params: { level: "loud" } }, ctx)).ok).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe("change-volume", () => {
  it("up and down move 10 %, mute toggles", async () => {
    const { ctx, calls } = fakes();
    expect((await changeVolume.run({ direction: "up" }, ctx)).message).toBe("Turned it up.");
    expect((await changeVolume.run({ direction: "down" }, ctx)).message).toBe("Turned it down.");
    expect((await changeVolume.run({ direction: "mute" }, ctx)).message).toBe(
      "Switched the sound off or back on.",
    );
    expect(calls).toEqual(["volume up 5", "volume down 5", "mute"]);
  });
});

describe("lock-computer", () => {
  it("locks, with no parameters", async () => {
    const { ctx, calls } = fakes();
    expect((await run({ skill: "lock-computer", params: {} }, ctx)).ok).toBe(true);
    expect(calls).toEqual(["lock"]);
    expect((await run({ skill: "lock-computer", params: { now: true } }, ctx)).ok).toBe(false);
    expect(lockComputer.name).toBe("lock-computer");
  });
});

describe("media-control", () => {
  it("sends the media key for each action", async () => {
    const { ctx, calls } = fakes();
    expect((await mediaControl.run({ action: "play-pause" }, ctx)).message).toBe(
      "Paused or played your media.",
    );
    expect((await mediaControl.run({ action: "next" }, ctx)).message).toBe(
      "Skipped to the next track.",
    );
    await mediaControl.run({ action: "previous" }, ctx);
    await mediaControl.run({ action: "stop" }, ctx);
    expect(calls).toEqual(["media play-pause", "media next", "media previous", "media stop"]);
  });

  it("refuses unknown actions", async () => {
    const { ctx } = fakes();
    expect((await run({ skill: "media-control", params: { action: "rewind" } }, ctx)).ok).toBe(
      false,
    );
  });
});

describe("window-control", () => {
  it("arranges the window in front", async () => {
    const { ctx, calls } = fakes();
    expect(await windowControl.run({ action: "snap-left" }, ctx)).toEqual({
      ok: true,
      message: "Moved the window to the left half.",
    });
    expect(calls).toEqual(["window snap-left"]);
  });

  it("says so when there is no window to act on", async () => {
    const { ctx } = fakes({ windows: { arrange: () => Promise.resolve(false) } });
    expect(await windowControl.run({ action: "minimize" }, ctx)).toEqual({
      ok: false,
      message: "There's no window in front for me to move.",
    });
  });
});

describe("find-file", () => {
  it("shows the one file that matches, selected in its folder", async () => {
    const { ctx, calls } = fakes();
    expect(await findFile.run({ name: "cv" }, ctx)).toEqual({
      ok: true,
      message: "Found CV.pdf. It's selected in its folder.",
    });
    expect(calls).toEqual([`show ${CV.path}`]);
  });

  it("asks which one when several match", async () => {
    const { ctx, calls } = fakes();
    expect(await findFile.run({ name: "notes" }, ctx)).toEqual({
      ok: false,
      message: "I found a few: notes.txt, notes-old.txt, Notes.docx. Which one?",
    });
    expect(calls).toEqual([]);
  });

  it("says plainly when nothing matches or search isn't possible", async () => {
    const { ctx } = fakes();
    expect((await findFile.run({ name: "taxes" }, ctx)).message).toBe(
      "I couldn't find a file called taxes in your folders.",
    );
    expect((await findFile.run({ name: "broken" }, ctx)).message).toBe(
      "I couldn't search your files right now.",
    );
  });
});

describe("set-timer and cancel-timers", () => {
  it("starts a timer, with or without a label", async () => {
    const { ctx, calls } = fakes();
    expect((await setTimer.run({ minutes: 20 }, ctx)).message).toBe("Timer set for 20 minutes.");
    expect((await setTimer.run({ minutes: 1, label: "call mum" }, ctx)).message).toBe(
      "I'll remind you to call mum in 1 minute.",
    );
    expect(calls).toEqual(['timer 20 ""', 'timer 1 "call mum"']);
  });

  it("refuses more than a day or less than a minute", async () => {
    const { ctx } = fakes();
    expect((await run({ skill: "set-timer", params: { minutes: 0 } }, ctx)).ok).toBe(false);
    expect((await run({ skill: "set-timer", params: { minutes: 1441 } }, ctx)).ok).toBe(false);
  });

  it("cancels every timer and says how many", async () => {
    const { ctx } = fakes();
    expect((await cancelTimers.run({}, ctx)).message).toBe("Cancelled 2 timers.");
    const none = fakes({ timers: { ...ctx.timers, cancelAll: () => Promise.resolve(0) } });
    expect((await cancelTimers.run({}, none.ctx)).message).toBe("You have no timers running.");
  });
});

describe("start-work-mode", () => {
  it("opens the mode's apps and folders and says what didn't open", async () => {
    const { ctx, calls } = fakes();
    expect(await startWorkMode.run({ mode: "work" }, ctx)).toEqual({
      ok: true,
      message: "Started Work. I couldn't open Slack.",
    });
    expect(calls).toEqual(["launch VS Code", "open D:/portfolio"]);
  });

  it("everything opened: a short message", async () => {
    const { ctx } = fakes({
      apps: {
        find: (name) => Promise.resolve({ kind: "one", item: { name, appId: name } }),
        launch: () => Promise.resolve(),
      },
    });
    expect((await startWorkMode.run({ mode: "Work" }, ctx)).message).toBe("Started Work.");
  });

  it("an unknown mode points to Memory", async () => {
    const { ctx } = fakes();
    expect(await startWorkMode.run({ mode: "gaming" }, ctx)).toEqual({
      ok: false,
      message: "I don't have a work mode called gaming. You can add one in Memory.",
    });
  });
});

describe("registry", () => {
  it("has every phase 8 skill once, each in its group", () => {
    const groups = Object.fromEntries(SKILLS.map((s) => [s.name, s.group]));
    expect(groups).toMatchObject({
      "find-file": "find-files",
      "set-volume": "system-controls",
      "change-volume": "system-controls",
      "lock-computer": "system-controls",
      "media-control": "media-windows",
      "window-control": "media-windows",
      "set-timer": "timers",
      "cancel-timers": "timers",
      "start-work-mode": "work-modes",
      remember: "remember",
    });
    expect(new Set(SKILLS.map((s) => s.name)).size).toBe(SKILLS.length);
  });
});
