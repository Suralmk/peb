import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Sandboxed preloads can't load a second file. If both preloads import the same module at run
// time, the build moves it into a shared chunk and the orb's bridge silently fails to load
// (window.peb is undefined). So the two preloads must share no run-time code.

const ROOT = resolve(import.meta.dirname, "../..");

// Relative imports that survive compilation (not `import type`, not only `type` names).
function runtimeImports(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const found: string[] = [];
  for (const m of source.matchAll(/^import\s+(type\s+)?([^;]+?)\s+from\s+"([^"]+)";/gm)) {
    const [, typeOnly, what = "", spec = ""] = m;
    if (typeOnly !== undefined || !spec.startsWith(".")) continue;
    const names = /\{([^}]*)\}/.exec(what)?.[1];
    const allTypes =
      names !== undefined &&
      !/^\s*\w/.test(what.replace(/\{[^}]*\}/, "").replace(/,/g, "")) &&
      names
        .split(",")
        .map((n) => n.trim())
        .filter((n) => n !== "")
        .every((n) => n.startsWith("type "));
    if (allTypes) continue;
    const base = join(dirname(file), spec);
    const target = [`${base}.ts`, join(base, "index.ts")].find((p) => existsSync(p));
    if (target !== undefined) found.push(target);
  }
  return found;
}

function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop() ?? "";
    for (const next of runtimeImports(file)) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

describe("preload bundles", () => {
  it("the app and orb preloads share no run-time module", () => {
    const app = reachable(join(ROOT, "src/preload/app.ts"));
    const orb = reachable(join(ROOT, "src/preload/orb.ts"));
    const shared = [...app].filter((f) => orb.has(f)).map((f) => f.slice(ROOT.length + 1));
    expect(shared).toEqual([]);
  });

  it("finds the run-time imports it should (the check is not empty)", () => {
    const orb = [...reachable(join(ROOT, "src/preload/orb.ts"))].map((f) =>
      f.slice(ROOT.length + 1).replace(/\\/g, "/"),
    );
    expect(orb).toContain("src/shared/voice.ts");
    expect(orb).not.toContain("src/shared/bridge.ts");
  });
});
