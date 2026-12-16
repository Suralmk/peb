import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  conversationFile,
  createConversation,
  createConverse,
  HISTORY_EXCHANGES,
  MAX_EXCHANGES,
} from "../../src/main/conversation";
import { isExchange } from "../../src/shared/conversation";
import type { OrbState } from "../../src/shared/orb";
import { cleanReply, MAX_REPLY_CHARS } from "../../src/shared/reply";

describe("createConversation", () => {
  it("keeps the last exchanges, oldest first", () => {
    const c = createConversation({ now: () => new Date("2026-12-10T10:00:00Z") });
    for (let i = 0; i < MAX_EXCHANGES + 5; i += 1)
      c.add(`q${String(i)}`, { ok: true, message: "a" });
    const list = c.list();
    expect(list).toHaveLength(MAX_EXCHANGES);
    expect(list[0]?.you).toBe("q5");
    expect(list[0]?.at).toBe("2026-12-10T10:00:00.000Z");
  });

  it("gives the brain the recent exchanges as turns, chat as well as tasks", () => {
    expect(HISTORY_EXCHANGES).toBeGreaterThanOrEqual(10);
    const c = createConversation();
    c.add("first", { ok: true, message: "old", reply: true });
    for (let i = 0; i < HISTORY_EXCHANGES; i += 1)
      c.add(`q${String(i)}`, { ok: true, message: `a${String(i)}`, reply: true });
    const history = c.history();
    expect(history).toHaveLength(HISTORY_EXCHANGES * 2);
    expect(history[0]).toEqual({ role: "user", text: "q0" });
    expect(history[1]).toEqual({ role: "assistant", text: "a0" });
  });

  it("clears", () => {
    const c = createConversation();
    c.add("hi", { ok: true, message: "Hi", reply: true });
    c.clear();
    expect(c.list()).toEqual([]);
    expect(c.history()).toEqual([]);
  });

  it("is kept on disk, so it carries on after Peb restarts", () => {
    const file = join(mkdtempSync(join(tmpdir(), "peb-chat-")), "conversation.json");
    const first = createConversation({ store: conversationFile(file) });
    first.add("my name is Sami", { ok: true, message: "Nice to meet you, Sami.", reply: true });
    const again = createConversation({ store: conversationFile(file) });
    expect(again.history()).toEqual([
      { role: "user", text: "my name is Sami" },
      { role: "assistant", text: "Nice to meet you, Sami." },
    ]);
  });

  it("sets a damaged file aside and starts empty", () => {
    const file = join(mkdtempSync(join(tmpdir(), "peb-chat-")), "conversation.json");
    writeFileSync(file, JSON.stringify([{ you: 42 }]));
    expect(createConversation({ store: conversationFile(file) }).list()).toEqual([]);
    expect(readFileSync(`${file}.bad`, "utf8")).toContain("42");
  });
});

describe("createConverse", () => {
  function setup(o: { speaks: boolean; orbAfterAsk: OrbState }) {
    let orb: OrbState = "idle";
    const said: string[] = [];
    let finishSpeech: () => void = () => undefined;
    const conversation = createConversation();
    const converse = createConverse({
      ask: (_text, history) => {
        orb = o.orbAfterAsk;
        return Promise.resolve({
          ok: true,
          message: `turns ${String(history.length)}`,
          reply: true,
        });
      },
      conversation,
      say: (text) => {
        said.push(text);
        if (!o.speaks) return Promise.resolve();
        // Like the speaker: the orb wakes at once, before the voice is ready.
        if (orb === "working") orb = "speaking";
        return new Promise((resolve) => (finishSpeech = resolve));
      },
      orb: { get: () => orb, set: (s) => (orb = s) },
    });
    return {
      converse,
      conversation,
      said,
      orb: () => orb,
      finish: () => {
        finishSpeech();
      },
    };
  }

  it("answers with the conversation so far and keeps the exchange", async () => {
    const t = setup({ speaks: false, orbAfterAsk: "working" });
    await t.converse.respond("hi");
    expect((await t.converse.respond("and then?")).message).toBe("turns 2");
    expect(t.conversation.list().map((e) => e.you)).toEqual(["hi", "and then?"]);
    expect(t.said).toEqual(["turns 0", "turns 2"]);
  });

  it("stays awake while Peb speaks a reply instead of going to sleep", async () => {
    const t = setup({ speaks: true, orbAfterAsk: "working" });
    await t.converse.respond("how are you?");
    expect(t.orb()).toBe("speaking");
    let done = false;
    void t.converse.speechDone().then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    t.finish();
    await t.converse.speechDone();
    expect(done).toBe(true);
  });

  it("settles to idle when Peb doesn't speak", async () => {
    const t = setup({ speaks: false, orbAfterAsk: "working" });
    await t.converse.respond("how are you?");
    expect(t.orb()).toBe("idle");
  });

  it("leaves a finished task's check alone", async () => {
    const t = setup({ speaks: false, orbAfterAsk: "done" });
    await t.converse.respond("open downloads");
    expect(t.orb()).toBe("done");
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
