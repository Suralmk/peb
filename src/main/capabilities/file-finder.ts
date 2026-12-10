import { readdir } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import type { FileEntry, NameMatch } from "../../skills/capabilities";

// Peb's own file search over the user's folders (agent-design §3; the Windows Search index would
// need a query built from user text). Bounded: depth, entry count, skipped folders, no links.

const MAX_DEPTH = 6;
const MAX_ENTRIES = 30_000;
const CACHE_MS = 5 * 60_000;
const MAX_NAMES = 3;
const SKIP = new Set(["node_modules", "appdata", "$recycle.bin", "system volume information"]);

async function walk(roots: readonly string[]): Promise<FileEntry[]> {
  const files: FileEntry[] = [];
  let seen = 0;
  const queue = roots.map((dir) => ({ dir, depth: 0 }));
  while (queue.length > 0 && seen < MAX_ENTRIES) {
    const next = queue.shift();
    if (next === undefined) break;
    let entries;
    try {
      entries = await readdir(next.dir, { withFileTypes: true });
    } catch {
      continue; // Gone, or no permission: skip it.
    }
    for (const entry of entries) {
      seen += 1;
      if (seen > MAX_ENTRIES) break;
      const name = entry.name;
      if (name.startsWith(".") || entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (next.depth < MAX_DEPTH && !SKIP.has(name.toLowerCase())) {
          queue.push({ dir: join(next.dir, name), depth: next.depth + 1 });
        }
      } else if (entry.isFile()) {
        files.push({ name, path: join(next.dir, name) });
      }
    }
  }
  return files;
}

const stem = (name: string): string => name.slice(0, name.length - extname(name).length);
const lower = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, " ");

// Like matchName, but two files with the same name in different folders are two answers, never
// one silent pick: exact name (without, then with extension), then starts with, then contains.
function matchFiles(files: readonly FileEntry[], query: string): NameMatch<FileEntry> {
  const q = lower(query);
  if (q === "") return { kind: "none" };
  const tiers = [
    (f: FileEntry) => lower(stem(f.name)) === q || lower(f.name) === q,
    (f: FileEntry) => lower(f.name).startsWith(q),
    (f: FileEntry) => lower(f.name).includes(q),
  ];
  for (const fits of tiers) {
    const hits = files.filter(fits);
    const [first] = hits;
    if (hits.length === 1 && first !== undefined) return { kind: "one", item: first };
    if (hits.length > 1) {
      const shared = (f: FileEntry) => hits.filter((h) => h.name === f.name).length > 1;
      const names = hits
        .slice(0, MAX_NAMES)
        .map((f) => (shared(f) ? `${f.name} (in ${basename(dirname(f.path))})` : f.name));
      return { kind: "many", names };
    }
  }
  return { kind: "none" };
}

export function createFileFinder(o: { roots: () => readonly string[]; now?: () => number }): {
  find: (name: string) => Promise<NameMatch<FileEntry>>;
} {
  const now = o.now ?? Date.now;
  let cache: { at: number; files: FileEntry[] } | undefined;

  return {
    find: async (name) => {
      if (cache === undefined || now() - cache.at > CACHE_MS) {
        cache = { at: now(), files: await walk([...new Set(o.roots())]) };
      }
      return matchFiles(cache.files, name);
    },
  };
}
