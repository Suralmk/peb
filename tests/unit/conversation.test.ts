import { describe, expect, it } from "vitest";
import { createConversation, HISTORY_EXCHANGES, MAX_EXCHANGES } from "../../src/main/conversation";
import { isExchange } from "../../src/shared/conversation";
import { cleanReply, MAX_REPLY_CHARS } from "../../src/shared/reply";

describe("createConversation", () => {
  it("keeps the last exchanges, oldest first", () => {
    const c = createConversation(() => new Date("2026-12-10T10:00:00Z"));
    for (let i = 0; i < MAX_EXCHANGES + 5; i += 1)
      c.add(`q${String(i)}`, { ok: true, message: "a" });
    const list = c.list();
    expect(list).toHaveLength(MAX_EXCHANGES);
    expect(list[0]?.you).toBe("q5");
    expect(list[0]?.at).toBe("2026-12-10T10:00:00.000Z");
  });

  it("gives the brain only the last few exchanges as turns", () => {
    const c = createConversation();
    c.add("hi", { ok: true, message: "Hi! What can I do?", reply: true });
    c.add("open downloads", { ok: true, message: "Opened Downloads." });
    c.add("a", { ok: false, message: "b" });
    c.add("c", { ok: true, message: "d", reply: true });
    const history = c.history();
    expect(history).toHaveLength(HISTORY_EXCHANGES * 2);
    expect(history[0]).toEqual({ role: "user", text: "open downloads" });
    expect(history[1]).toEqual({ role: "assistant", text: "Opened Downloads." });
  });

  it("clears", () => {
    const c = createConversation();
    c.add("hi", { ok: true, message: "Hi", reply: true });
    c.clear();
    expect(c.list()).toEqual([]);
    expect(c.history()).toEqual([]);
  });
});

describe("isExchange", () => {
  it("accepts a well-formed exchange and refuses others", () => {
    expect(isExchange({ at: "x", you: "hi", peb: { ok: true, message: "Hi", reply: true } })).toBe(
      true,
    );
    expect(isExchange({ at: "x", you: "hi", peb: { ok: "yes", message: "Hi" } })).toBe(false);
    expect(isExchange({ at: "x", you: "hi", peb: { ok: true, message: "Hi", reply: 1 } })).toBe(
      false,
    );
    expect(isExchange(null)).toBe(false);
  });
});

describe("cleanReply", () => {
  it("removes markdown, links and extra space", () => {
    expect(cleanReply("**Sure!**  Here's [a link](https://x.y) and `code`.\n\n# Done")).toBe(
      "Sure! Here's a link and code . Done",
    );
  });

  it("drops a local model's thinking", () => {
    expect(cleanReply("<think>hmm</think>12 is 15% of 80.")).toBe("12 is 15% of 80.");
  });

  it("cuts a long answer at a sentence end", () => {
    const long = "This is a sentence. ".repeat(40);
    const out = cleanReply(long);
    expect(out.length).toBeLessThanOrEqual(MAX_REPLY_CHARS);
    expect(out.endsWith(".")).toBe(true);
  });
});
