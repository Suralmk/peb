import { describe, expect, it } from "vitest";
import { disclosure } from "../../src/app/onboarding/disclosure";
import { nextStep, prevStep } from "../../src/app/onboarding/steps";

describe("setup steps", () => {
  it("moves forward one step at a time and stops at Done", () => {
    expect(nextStep(0)).toBe(1);
    expect(nextStep(5)).toBe(6);
    expect(nextStep(6)).toBe(6);
  });

  it("moves back one step and stops at Welcome", () => {
    expect(prevStep(2)).toBe(1);
    expect(prevStep(1)).toBe(0);
    expect(prevStep(0)).toBe(0);
  });
});

describe("disclosure", () => {
  it("names the brain provider and keeps a local voice local", () => {
    expect(disclosure("openai", "whisper-local")).toBe(
      "What you ask, with what I know about you, is sent to OpenAI to understand it. Your voice stays on this computer.",
    );
  });

  it("says everything stays when both run on this computer", () => {
    expect(disclosure("ollama", "whisper-local")).toBe("Everything stays on this computer.");
  });

  it("names both providers when they differ", () => {
    expect(disclosure("anthropic", "deepgram")).toBe(
      "What you ask, with what I know about you, is sent to Anthropic, and your voice to Deepgram.",
    );
  });

  it("names the provider once when it is the same", () => {
    expect(disclosure("openai", "openai")).toBe(
      "What you ask, what I know about you and your voice are sent to OpenAI.",
    );
  });

  it("says that Hasab keeps the words, for its ears and for its voice", () => {
    expect(disclosure("gemini", "hasab")).toBe(
      "What you ask, with what I know about you, is sent to Google Gemini, and your voice to Hasab. Hasab keeps those words in your Hasab account.",
    );
    expect(disclosure("ollama", "whisper-local", "hasab")).toContain(
      "Hasab keeps those words in your Hasab account.",
    );
    expect(disclosure("gemini", "deepgram", "deepgram")).not.toContain("Hasab");
  });

  it("explains a cloud voice with a local brain", () => {
    expect(disclosure("ollama", "deepgram")).toBe(
      "Your voice is sent to Deepgram to turn it into words. Everything else stays on this computer.",
    );
  });
});
