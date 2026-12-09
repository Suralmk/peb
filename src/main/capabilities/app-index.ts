import type { AppEntry, NameMatch } from "../../skills/capabilities";
import { isRecord } from "../../shared/validate";
import { matchName } from "./match-name";

export const APP_INDEX_REFRESH_MS = 60_000;

const NOT_APPS = /\b(uninstall|uninstaller)\b/i;

// Reads `Get-StartApps | ConvertTo-Json` output. PowerShell prints a single object, not a list,
// when there is only one app.
export function parseStartApps(json: string): AppEntry[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  const rows = Array.isArray(data) ? (data as unknown[]) : [data];
  const apps: AppEntry[] = [];
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const name = row["Name"];
    const appId = row["AppID"];
    if (typeof name !== "string" || typeof appId !== "string") continue;
    if (name.trim() === "" || appId.trim() === "" || NOT_APPS.test(name)) continue;
    apps.push({ name: name.trim(), appId });
  }
  return apps;
}

// The apps Peb can open, by name. Loaded once (in the background at start), and reloaded when a
// name is not found, at most once a minute, so newly installed apps show up.
export function createAppIndex(
  load: () => Promise<string>,
  now: () => number = Date.now,
): {
  warm: () => void;
  find: (name: string) => Promise<NameMatch<AppEntry> | { kind: "unavailable" }>;
} {
  let apps: Promise<AppEntry[] | undefined> | undefined;
  let loadedAt = 0;

  const reload = (): Promise<AppEntry[] | undefined> => {
    loadedAt = now();
    apps = load().then(
      (json) => parseStartApps(json),
      () => undefined,
    );
    return apps;
  };

  return {
    warm: () => {
      if (apps === undefined) void reload();
    },
    find: async (name) => {
      let list = await (apps ?? reload());
      let result = list === undefined ? undefined : matchName(list, (a) => a.name, name);
      if (
        (result === undefined || result.kind === "none") &&
        now() - loadedAt >= APP_INDEX_REFRESH_MS
      ) {
        list = await reload();
        result = list === undefined ? undefined : matchName(list, (a) => a.name, name);
      }
      return result ?? { kind: "unavailable" };
    },
  };
}
