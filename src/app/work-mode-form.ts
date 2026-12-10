import type { WorkMode } from "../shared/memory";
import { fail, ok, type Result } from "../shared/result";

const listOf = (text: string): string[] =>
  text
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");

// The "Add work mode" form: a name and comma lists of apps and folders. Memory's own checks
// still decide (lengths, duplicates, at most 10 of each).
export function parseModeForm(name: string, apps: string, folders: string): Result<WorkMode> {
  const mode = {
    name: name.trim().replace(/\s+mode$/i, ""),
    apps: listOf(apps),
    folders: listOf(folders),
  };
  if (mode.name === "") return fail("Give the mode a name.");
  if (mode.apps.length + mode.folders.length === 0) return fail("Add at least one app or folder.");
  return ok(mode);
}

export const describeMode = (mode: WorkMode): string => [...mode.apps, ...mode.folders].join(" · ");
