import { describe, expect, it } from "vitest";
import { createOrbPresence } from "../../src/main/orb-presence";

describe("createOrbPresence", () => {
  it("shows the orb when nothing hides it", () => {
    const seen: boolean[] = [];
    const presence = createOrbPresence((v) => seen.push(v));
    expect(presence.visible()).toBe(true);
    expect(seen).toEqual([]);
  });

  it("hides for any one reason", () => {
    for (const reason of ["fullscreen", "app-window", "idle-hide"] as const) {
      const presence = createOrbPresence(() => undefined);
      presence.set(reason, true);
      expect(presence.visible()).toBe(false);
    }
  });

  it("stays hidden until every reason is gone", () => {
    const seen: boolean[] = [];
    const presence = createOrbPresence((v) => seen.push(v));
    presence.set("fullscreen", true);
    presence.set("app-window", true);
    presence.set("app-window", false);
    expect(presence.visible()).toBe(false);
    presence.set("fullscreen", false);
    expect(presence.visible()).toBe(true);
    expect(seen).toEqual([false, true]);
  });
});
