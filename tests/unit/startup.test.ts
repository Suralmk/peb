import { describe, expect, it } from "vitest";
import { initStartWithWindows } from "../../src/main/startup";

describe("initStartWithWindows", () => {
  it("never touches the login items in development", () => {
    const calls: boolean[] = [];
    const state = initStartWithWindows({
      isPackaged: false,
      state: { startupInitialised: false },
      setLoginItem: (open) => calls.push(open),
    });
    expect(calls).toEqual([]);
    expect(state).toEqual({ startupInitialised: false });
  });

  it("turns start with Windows on once, on the first packaged start", () => {
    const calls: boolean[] = [];
    const state = initStartWithWindows({
      isPackaged: true,
      state: { startupInitialised: false },
      setLoginItem: (open) => calls.push(open),
    });
    expect(calls).toEqual([true]);
    expect(state).toEqual({ startupInitialised: true });
  });

  it("leaves the user's choice alone after the first start", () => {
    const calls: boolean[] = [];
    initStartWithWindows({
      isPackaged: true,
      state: { startupInitialised: true },
      setLoginItem: (open) => calls.push(open),
    });
    expect(calls).toEqual([]);
  });
});
