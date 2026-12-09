import { describe, expect, it } from "vitest";
import { computeOrbBounds } from "../../src/main/orb-bounds";

describe("computeOrbBounds", () => {
  it("centres above the taskbar at 1280 x 800", () => {
    expect(computeOrbBounds({ x: 0, y: 0, width: 1280, height: 752 })).toEqual({
      x: 300,
      y: 512,
      width: 680,
      height: 240,
    });
  });

  it("follows a different work area height", () => {
    expect(computeOrbBounds({ x: 0, y: 0, width: 1920, height: 1032 })).toEqual({
      x: 620,
      y: 792,
      width: 680,
      height: 240,
    });
  });

  it("respects the work area offset", () => {
    expect(computeOrbBounds({ x: 1920, y: 0, width: 1366, height: 728 })).toEqual({
      x: 2263,
      y: 488,
      width: 680,
      height: 240,
    });
  });

  it("uses whole pixels for odd widths", () => {
    expect(computeOrbBounds({ x: 0, y: 0, width: 1281, height: 752 }).x).toBe(300);
  });
});

describe("computeOrbBounds with a position", () => {
  const area = { x: 0, y: 0, width: 1280, height: 752 };

  it("keeps the centre position as before", () => {
    expect(computeOrbBounds(area, "center").x).toBe(300);
  });

  it("puts the orb near the left edge", () => {
    expect(computeOrbBounds(area, "left")).toEqual({ x: -249, y: 512, width: 680, height: 240 });
  });

  it("puts the orb near the right edge", () => {
    expect(computeOrbBounds(area, "right")).toEqual({ x: 849, y: 512, width: 680, height: 240 });
  });
});
