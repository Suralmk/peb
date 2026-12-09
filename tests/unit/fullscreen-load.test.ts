import { describe, expect, it, vi } from "vitest";

// If koffi's native module is missing, importing it throws. Peb must still start.
vi.mock("koffi", () => {
  throw new Error("Cannot find the native Koffi module");
});

describe("full-screen query loading", () => {
  it("does not load koffi when the module is imported", async () => {
    const module = await import("../../src/main/os/fullscreen");
    expect(typeof module.queryUserNotificationState).toBe("function");
  });

  it("throws when asked and koffi cannot load, so the watcher keeps the orb visible", async () => {
    const { queryUserNotificationState } = await import("../../src/main/os/fullscreen");
    const missingKoffi = (): never => {
      throw new Error("Cannot find the native Koffi module");
    };
    expect(() => queryUserNotificationState(missingKoffi)).toThrow("native Koffi");
  });
});
