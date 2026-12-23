import { describe, expect, it } from "vitest";
import { voiceLine } from "../../src/app/voice-line";

describe("voiceLine", () => {
  it("says it is listening, then shows the words while they are said", () => {
    expect(
      voiceLine({ state: "listening", pill: { mode: "listening", text: "Listening…" } }, undefined),
    ).toEqual({ peb: "Listening…", tone: "working" });
    expect(
      voiceLine({ state: "listening", pill: { mode: "words", text: "open down" } }, undefined),
    ).toEqual({ you: "open down", peb: "Listening…", tone: "working" });
  });

  it("keeps the words while Peb works on them", () => {
    expect(
      voiceLine({ state: "busy", pill: { mode: "words", text: "open downloads" } }, undefined),
    ).toEqual({ you: "open downloads", peb: "Working on it…", tone: "working" });
  });

  it("says why nothing was heard, even with older answers in the conversation", () => {
    const pill = { mode: "message", text: "I didn't hear anything." } as const;
    expect(voiceLine({ state: "idle", pill }, "I opened Downloads.")).toEqual({
      peb: "I didn't hear anything.",
      tone: "note",
    });
  });

  it("never repeats an answer that is already in the conversation", () => {
    const pill = { mode: "message", text: "It's Wednesday." } as const;
    expect(voiceLine({ state: "idle", pill }, "It's Wednesday.")).toBeUndefined();
  });

  it("adds nothing when Peb is idle", () => {
    expect(voiceLine({ state: "idle", pill: null }, "Hi")).toBeUndefined();
  });
});
