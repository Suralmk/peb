import type { BrainProvider } from "../../shared/settings";
import { anthropic } from "./anthropic";
import { gemini } from "./gemini";
import { ollama } from "./ollama";
import { openai } from "./openai";
import type { LlmProvider } from "./types";

export const LLM_PROVIDERS: Record<BrainProvider, LlmProvider> = {
  openai,
  anthropic,
  gemini,
  ollama,
};
