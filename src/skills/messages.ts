import type { FolderLookup } from "./capabilities";

// Shared plain-words replies.
export const whichOne = (names: readonly string[]): string =>
  `I found a few: ${names.join(", ")}. Which one?`;

export function folderProblem(
  lookup: Exclude<FolderLookup, { kind: "one" }>,
  asked: string,
): string {
  switch (lookup.kind) {
    case "none":
      return `I couldn't find a folder called ${asked}. You can add it in Memory.`;
    case "many":
      return whichOne(lookup.names);
    case "not-allowed":
      return `I can't open ${lookup.name}. It's outside your folders.`;
    case "missing":
      return `${lookup.name} isn't there anymore.`;
  }
}
