import { describe, expect, it } from "vitest";
import { createHoverReport, HOVER_REPORT_GAP_MS } from "../../src/orb/hover-report";

describe("createHoverReport", () => {
  it("reports a pointer move over the core even when no pointerenter came", () => {
    let time = 1000;
    let reports = 0;
    const hover = createHoverReport(
      () => (reports += 1),
      () => time,
    );
    hover.move();
    expect(reports).toBe(1);
    time += 10;
    hover.move();
    expect(reports).toBe(1);
    time += HOVER_REPORT_GAP_MS;
    hover.move();
    expect(reports).toBe(2);
  });

  it("always reports pointerenter", () => {
    let reports = 0;
    const hover = createHoverReport(
      () => (reports += 1),
      () => 5,
    );
    hover.enter();
    hover.enter();
    expect(reports).toBe(2);
  });
});
