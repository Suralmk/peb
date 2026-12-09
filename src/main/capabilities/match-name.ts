import type { NameMatch } from "../../skills/capabilities";

const MAX_CANDIDATES = 5;
const normalise = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, " ");

// Matches a spoken name to one item: exact name first, then the single name that starts with
// it, then the single name that contains it. Several fits are returned so Peb can ask; Peb never
// guesses between them.
export function matchName<T>(
  items: readonly T[],
  nameOf: (item: T) => string,
  query: string,
): NameMatch<T> {
  const q = normalise(query);
  if (q === "") return { kind: "none" };

  const tiers = [
    (n: string) => n === q,
    (n: string) => n.startsWith(q),
    (n: string) => n.includes(q),
  ];
  for (const fits of tiers) {
    const found = new Map<string, T>();
    for (const item of items) {
      const name = normalise(nameOf(item));
      if (fits(name) && !found.has(name)) found.set(name, item);
    }
    const hits = [...found.values()];
    const first = hits[0];
    if (hits.length === 1 && first !== undefined) return { kind: "one", item: first };
    if (hits.length > 1) {
      return { kind: "many", names: hits.slice(0, MAX_CANDIDATES).map(nameOf) };
    }
  }
  return { kind: "none" };
}
