import { describe, expect, it } from "vitest";
import { createInput, VK } from "../../src/main/os/input";

function harness(o: { front?: string | null } = {}) {
  const events: string[] = [];
  const front = o.front === undefined ? "Notepad" : o.front;
  const input = createInput({
    keybd: (vk, flags) =>
      events.push(`${vk.toString(16)}${flags & 2 ? " up" : " down"}${flags & 1 ? " ext" : ""}`),
    foreground: () => (front === null ? null : { cls: front }),
    className: (w) => (w as { cls: string }).cls,
    show: (w, cmd) => {
      events.push(`show ${(w as { cls: string }).cls} ${String(cmd)}`);
      return true;
    },
    lock: () => {
      events.push("lock");
      return true;
    },
  });
  return { input, events };
}

describe("createInput", () => {
  it("presses a volume key the number of times asked, as an extended key", async () => {
    const h = harness();
    await h.input.keys.volume("up", 2);
    expect(h.events).toEqual(["af down ext", "af up ext", "af down ext", "af up ext"]);
  });

  it("mute and media keys are single presses of fixed codes", async () => {
    const h = harness();
    await h.input.keys.mute();
    await h.input.keys.media("play-pause");
    await h.input.keys.media("next");
    expect(h.events).toEqual([
      "ad down ext",
      "ad up ext",
      "b3 down ext",
      "b3 up ext",
      "b0 down ext",
      "b0 up ext",
    ]);
  });

  it("minimize, maximize and restore act on the window in front", async () => {
    const h = harness();
    expect(await h.input.windows.arrange("minimize")).toBe(true);
    await h.input.windows.arrange("maximize");
    await h.input.windows.arrange("restore");
    expect(h.events).toEqual(["show Notepad 6", "show Notepad 3", "show Notepad 9"]);
  });

  it("snaps and the desktop use Windows key shortcuts, releasing keys in reverse", async () => {
    const h = harness();
    await h.input.windows.arrange("snap-left");
    expect(h.events).toEqual(["5b down ext", "25 down ext", "25 up ext", "5b up ext"]);
    h.events.length = 0;
    await h.input.windows.arrange("show-desktop");
    expect(h.events).toEqual(["5b down ext", "44 down", "44 up", "5b up ext"]);
  });

  it("does nothing when no window, the desktop or the taskbar is in front", async () => {
    for (const front of [null, "Progman", "WorkerW", "Shell_TrayWnd"]) {
      const h = harness({ front });
      expect(await h.input.windows.arrange("minimize")).toBe(false);
      expect(h.events).toEqual([]);
    }
  });

  it("show-desktop works with nothing in front", async () => {
    const h = harness({ front: null });
    expect(await h.input.windows.arrange("show-desktop")).toBe(true);
  });

  it("locks the computer", async () => {
    const h = harness();
    await h.input.session.lock();
    expect(h.events).toEqual(["lock"]);
  });

  it("uses only the documented virtual-key codes", () => {
    expect(VK).toEqual({
      VOLUME_MUTE: 0xad,
      VOLUME_DOWN: 0xae,
      VOLUME_UP: 0xaf,
      MEDIA_NEXT: 0xb0,
      MEDIA_PREV: 0xb1,
      MEDIA_STOP: 0xb2,
      MEDIA_PLAY_PAUSE: 0xb3,
      LWIN: 0x5b,
      LEFT: 0x25,
      RIGHT: 0x27,
      D: 0x44,
    });
  });
});
