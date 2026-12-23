import { describe, expect, it } from "vitest";
import {
  createAppWindowOptions,
  isAllowedNavigation,
  createOrbWindowOptions,
  resolveRendererUrl,
} from "../../src/main/window-options";

describe("createAppWindowOptions", () => {
  const options = createAppWindowOptions("C:/peb/out/preload/index.mjs");

  it("keeps the renderer away from Node", () => {
    expect(options.webPreferences?.contextIsolation).toBe(true);
    expect(options.webPreferences?.nodeIntegration).toBe(false);
    expect(options.webPreferences?.sandbox).toBe(true);
  });

  it("uses the given preload script", () => {
    expect(options.webPreferences?.preload).toBe("C:/peb/out/preload/index.mjs");
  });

  it("paints Night before content to avoid a white flash", () => {
    expect(options.backgroundColor).toBe("#050816");
    expect(options.show).toBe(false);
  });

  it("opens about 1280 wide", () => {
    expect(options.width).toBe(1280);
  });
});

describe("isAllowedNavigation", () => {
  it("blocks external pages in production", () => {
    expect(isAllowedNavigation("https://example.com", undefined)).toBe(false);
  });

  it("allows the dev server origin", () => {
    expect(isAllowedNavigation("http://localhost:5173/x", "http://localhost:5173")).toBe(true);
  });

  it("blocks a different port on localhost", () => {
    expect(isAllowedNavigation("http://localhost:5174/", "http://localhost:5173")).toBe(false);
  });

  it("blocks invalid urls", () => {
    expect(isAllowedNavigation("not a url", "http://localhost:5173")).toBe(false);
  });
});

describe("resolveRendererUrl", () => {
  it("ignores the dev server variable in a packaged app", () => {
    expect(resolveRendererUrl(true, "http://evil.example")).toBeUndefined();
  });

  it("uses the dev server in development", () => {
    expect(resolveRendererUrl(false, "http://localhost:5173")).toBe("http://localhost:5173");
  });

  it("falls back to the built files when no dev server is set", () => {
    expect(resolveRendererUrl(false, undefined)).toBeUndefined();
  });
});

describe("createOrbWindowOptions", () => {
  const options = createOrbWindowOptions("C:/peb/out/preload/orb.cjs");

  it("is a transparent, frameless overlay", () => {
    expect(options.transparent).toBe(true);
    expect(options.frame).toBe(false);
    expect(options.hasShadow).toBe(false);
    expect(options.backgroundColor).toBe("#00000000");
  });

  it("never takes focus or shows in the taskbar", () => {
    expect(options.focusable).toBe(false);
    expect(options.skipTaskbar).toBe(true);
    expect(options.show).toBe(false);
  });

  it("stays on top and keeps its size", () => {
    expect(options.alwaysOnTop).toBe(true);
    expect(options.resizable).toBe(false);
    expect(options.width).toBe(680);
    expect(options.height).toBe(560);
  });

  it("keeps the orb renderer away from Node", () => {
    expect(options.webPreferences?.contextIsolation).toBe(true);
    expect(options.webPreferences?.nodeIntegration).toBe(false);
    expect(options.webPreferences?.sandbox).toBe(true);
    expect(options.webPreferences?.preload).toBe("C:/peb/out/preload/orb.cjs");
  });
});
