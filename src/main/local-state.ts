import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Small facts Peb remembers about itself between starts. Not user data, not settings.
export type LocalState = { startupInitialised: boolean };

const DEFAULTS: LocalState = { startupInitialised: false };

export function readLocalState(file: string): LocalState {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "startupInitialised" in parsed &&
      typeof parsed.startupInitialised === "boolean"
    ) {
      return { startupInitialised: parsed.startupInitialised };
    }
  } catch {
    // Missing or unreadable file: fall back to defaults.
  }
  return { ...DEFAULTS };
}

export function writeLocalState(file: string, state: LocalState): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(state, null, 2));
}

// Startup must never stop because this small file cannot be saved (locked or full disk).
export function saveLocalStateSafely(
  file: string,
  state: LocalState,
  onError: (error: unknown) => void,
): boolean {
  try {
    writeLocalState(file, state);
    return true;
  } catch (error) {
    onError(error);
    return false;
  }
}
