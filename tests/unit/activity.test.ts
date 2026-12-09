import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createActivityLog, MAX_ACTIVITY } from "../../src/main/activity";

const file = () => join(mkdtempSync(join(tmpdir(), "peb-activity-")), "activity.json");

describe("createActivityLog", () => {
  it("lists the newest first", () => {
    const log = createActivityLog(file());
    log.add({ at: "2026-12-09T10:00:00.000Z", message: "Opened Spotify.", ok: true });
    log.add({ at: "2026-12-09T10:05:00.000Z", message: "Opened Downloads.", ok: true });
    expect(log.recent(5).map((e) => e.message)).toEqual(["Opened Downloads.", "Opened Spotify."]);
  });

  it("keeps only the latest entries", () => {
    const log = createActivityLog(file());
    for (let i = 0; i < MAX_ACTIVITY + 5; i += 1) {
      log.add({ at: new Date(i * 1000).toISOString(), message: `Run ${String(i)}`, ok: true });
    }
    expect(log.recent(1000).length).toBe(MAX_ACTIVITY);
    expect(log.recent(1)[0]?.message).toBe(`Run ${String(MAX_ACTIVITY + 4)}`);
  });

  it("survives a restart", () => {
    const f = file();
    createActivityLog(f).add({
      at: "2026-12-09T10:00:00.000Z",
      message: "Opened Spotify.",
      ok: true,
    });
    expect(createActivityLog(f).recent(5)).toHaveLength(1);
  });
});
