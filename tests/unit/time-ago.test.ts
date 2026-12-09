import { describe, expect, it } from "vitest";
import { timeAgo } from "../../src/app/time-ago";

const now = new Date(2026, 11, 9, 14, 30);
const at = (h: number, m: number, day = 9) => new Date(2026, 11, day, h, m).toISOString();

describe("timeAgo", () => {
  it("says just now for the last minute", () => {
    expect(timeAgo(at(14, 30), now)).toBe("Just now");
  });

  it("counts minutes, then hours", () => {
    expect(timeAgo(at(14, 28), now)).toBe("2 min ago");
    expect(timeAgo(at(13, 25), now)).toBe("1 hr ago");
    expect(timeAgo(at(12, 0), now)).toBe("2 hr ago");
  });

  it("gives the time for earlier today, and the date before that", () => {
    expect(timeAgo(at(9, 5), now)).toBe("Today, 09:05");
    expect(timeAgo(at(18, 40, 7), now)).toBe("7 Dec, 18:40");
  });
});
