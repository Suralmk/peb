import { MAX_NOTE_CHARS } from "../shared/memory";
import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";

export const REMEMBER_MESSAGES = {
  saved: "Got it. I'll remember that.",
  known: "I already know that.",
  full: "I can't remember more things. You can remove some in Memory.",
  failed: "I couldn't save that. Try again.",
} as const;

// Saves one thing the user wants Peb to know (v0.3.0). It is shown in Memory under "Things you
// told me", can be removed there, and goes to the brain with later requests.
export const remember = defineSkill({
  name: "remember",
  group: "remember",
  description:
    "Remember one fact the user tells you about themselves, their life or their preferences, " +
    "written as a short sentence in the third person, so you can use it later.",
  examples: [
    "Remember that my sister's name is Sara",
    "Remember I'm vegetarian",
    "Don't forget that my office is on the third floor",
  ],
  params: params({ fact: str({ min: 2, max: MAX_NOTE_CHARS }) }),
  run: async ({ fact }, ctx) => {
    const added = await ctx.notes.add(fact);
    return added === "saved" || added === "known"
      ? done(REMEMBER_MESSAGES[added])
      : failed(REMEMBER_MESSAGES[added]);
  },
});
