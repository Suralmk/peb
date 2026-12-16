import { describe, expect, it } from "vitest";
import { buildTrayMenuTemplate } from "../../src/main/tray-menu";

const noop = (): void => undefined;
const labels = (isDev: boolean) =>
  buildTrayMenuTemplate({
    isDev,
    current: "working",
    onOpen: noop,
    onQuit: noop,
    onState: noop,
  }).map((i) => (i.type === "separator" ? "separator" : i.label));

describe("buildTrayMenuTemplate", () => {
  it("shows the orb state menu in development", () => {
    expect(labels(true)).toEqual(["Open Peb", "Orb state", "separator", "Quit Peb"]);
  });

  it("hides the orb state menu in packaged builds", () => {
    expect(labels(false)).toEqual(["Open Peb", "separator", "Quit Peb"]);
  });

  it("lists the five states as radio items with the current one checked", () => {
    const menu = buildTrayMenuTemplate({
      isDev: true,
      current: "working",
      onOpen: noop,
      onQuit: noop,
      onState: noop,
    });
    const sub = menu[1]?.submenu;
    expect(Array.isArray(sub)).toBe(true);
    const items = sub as { label?: string; type?: string; checked?: boolean }[];
    expect(items.map((i) => i.label)).toEqual(["Idle", "Listening", "Working", "Speaking", "Done"]);
    expect(items.every((i) => i.type === "radio")).toBe(true);
    expect(items.find((i) => i.checked)?.label).toBe("Working");
  });

  it("calls onState when a state is picked", () => {
    const picked: string[] = [];
    const menu = buildTrayMenuTemplate({
      isDev: true,
      current: "idle",
      onOpen: noop,
      onQuit: noop,
      onState: (s) => picked.push(s),
    });
    const items = menu[1]?.submenu as { click?: () => void }[];
    items[4]?.click?.();
    expect(picked).toEqual(["done"]);
  });
});
