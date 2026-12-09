import { realpath, stat } from "node:fs/promises";
import { isAbsolute, relative } from "node:path";
import type { FolderLookup } from "../../skills/capabilities";
import type { NamedFolder } from "../../shared/memory";
import { matchName } from "./match-name";

const isInside = (child: string, parent: string): boolean => {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};

async function realFolder(path: string): Promise<string | undefined> {
  try {
    const real = await realpath(path);
    return (await stat(real)).isDirectory() ? real : undefined;
  } catch {
    return undefined;
  }
}

// Finds a folder by name: the user's saved folders (Memory) first, then known folders such as
// Downloads. Peb opens a folder only if its real path (after junctions and links) is inside the
// user's home folder or inside a folder the user saved.
export function createFolderFinder(o: {
  home: string;
  saved: () => readonly NamedFolder[];
  known: () => readonly NamedFolder[];
}): { find: (name: string) => Promise<FolderLookup> } {
  return {
    find: async (name) => {
      const saved = o.saved();
      const savedNames = new Set(saved.map((f) => f.name.toLowerCase()));
      const candidates = [
        ...saved,
        ...o.known().filter((k) => !savedNames.has(k.name.toLowerCase())),
      ];
      const match = matchName(candidates, (f) => f.name, name);
      if (match.kind !== "one") return match;

      const folder = match.item;
      const real = await realFolder(folder.path);
      if (real === undefined) return { kind: "missing", name: folder.name };

      const roots = [
        await realFolder(o.home),
        ...(await Promise.all(saved.map((f) => realFolder(f.path)))),
      ];
      const allowed = roots.some((root) => root !== undefined && isInside(real, root));
      if (!allowed) return { kind: "not-allowed", name: folder.name };
      return { kind: "one", item: { name: folder.name, path: real } };
    },
  };
}
