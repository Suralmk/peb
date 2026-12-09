import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Writes to a temp file first, then renames it over the target, so a crash mid-write never
// leaves a half-written file behind.
export function writeFileAtomic(file: string, data: string | Buffer): void {
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  writeFileSync(temp, data);
  renameSync(temp, file);
}
