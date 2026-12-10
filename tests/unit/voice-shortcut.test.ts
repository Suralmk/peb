import { describe, expect, it } from "vitest";
import { createVoiceShortcut } from "../../src/main/voice-shortcut";

function harness(taken: string[] = []) {
  const registered = new Set<string>();
  let presses = 0;
  const shortcut = createVoiceShortcut({
    register: (acc, fn) => {
      if (taken.includes(acc)) return false;
      registered.add(acc);
      fn();
      return true;
    },
    unregister: (acc) => registered.delete(acc),
    onPress: () => {
      presses += 1;
    },
  });
  return { shortcut, registered, presses: () => presses };
}

describe("createVoiceShortcut", () => {
  it("registers the Settings shortcut as an accelerator wired to onPress", () => {
    const h = harness();
    expect(h.shortcut.apply("Ctrl + Alt + Space")).toBe(true);
    expect([...h.registered]).toEqual(["Ctrl+Alt+Space"]);
    expect(h.presses()).toBe(1);
  });

  it("swaps to a new shortcut and lets go of the old one", () => {
    const h = harness();
    h.shortcut.apply("Ctrl + Alt + Space");
    expect(h.shortcut.apply("Alt + F9")).toBe(true);
    expect([...h.registered]).toEqual(["Alt+F9"]);
  });

  it("keeps the old shortcut when the new one is taken or not a shortcut", () => {
    const h = harness(["Alt+F9"]);
    h.shortcut.apply("Ctrl + Alt + Space");
    expect(h.shortcut.apply("Alt + F9")).toBe(false);
    expect(h.shortcut.apply("Banana")).toBe(false);
    expect([...h.registered]).toEqual(["Ctrl+Alt+Space"]);
  });

  it("applying the same shortcut again is fine and registers nothing new", () => {
    const h = harness();
    h.shortcut.apply("Ctrl + Alt + Space");
    expect(h.shortcut.apply("ctrl+alt+space")).toBe(true);
    expect(h.presses()).toBe(1);
  });

  it("dispose lets go of the shortcut", () => {
    const h = harness();
    h.shortcut.apply("Ctrl + Alt + Space");
    h.shortcut.dispose();
    expect(h.registered.size).toBe(0);
  });
});
