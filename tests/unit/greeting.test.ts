import { describe, expect, it } from "vitest";
import { greeting } from "../../src/app/greeting";

describe("greeting", () => {
  it("says good morning from 5 to 11", () => {
    expect(greeting(5, "")).toBe("Good morning");
    expect(greeting(11, "")).toBe("Good morning");
  });

  it("says good afternoon from 12 to 17", () => {
    expect(greeting(12, "")).toBe("Good afternoon");
    expect(greeting(17, "")).toBe("Good afternoon");
  });

  it("says good evening from 18 until 4", () => {
    expect(greeting(18, "")).toBe("Good evening");
    expect(greeting(23, "")).toBe("Good evening");
    expect(greeting(3, "")).toBe("Good evening");
  });

  it("adds the name when there is one", () => {
    expect(greeting(20, "Sami")).toBe("Good evening, Sami");
  });

  it("ignores a name that is only spaces", () => {
    expect(greeting(20, "   ")).toBe("Good evening");
  });
});
