import type { CloseResult, NameMatch, OpenApp } from "../../skills/capabilities";

// Finds apps by the windows they have open, and closes or focuses them (v0.3.1).
// The spoken name is only ever compared with names Peb read from Windows itself; nothing from
// the user or the model is passed to Windows. Closing posts WM_CLOSE, the same message as the
// window's ✕ button, so the app can ask to save. Peb never ends a process.

// One top-level window as Windows reports it. The binding (win32-windows.ts) already leaves out
// windows that aren't shown on the taskbar: hidden, untitled, owned, tool and cloaked windows.
export type RawWindow = {
  handle: unknown;
  title: string;
  className: string;
  pid: number;
  // Full path of the program, "" when Windows would not say.
  exePath: string;
};

export type WindowSystem = {
  // Front-most window first.
  list: () => RawWindow[];
  close: (handle: unknown) => void;
  focus: (handle: unknown) => boolean;
  stillOpen: (handle: unknown) => boolean;
};

// The desktop, taskbar and other parts of Windows itself: never an app to close or switch to.
const SHELL_CLASSES = new Set([
  "Progman",
  "WorkerW",
  "Shell_TrayWnd",
  "Shell_SecondaryTrayWnd",
  "Windows.UI.Core.CoreWindow",
]);
const SHELL_PROGRAMS = new Set([
  "searchhost",
  "startmenuexperiencehost",
  "shellexperiencehost",
  "textinputhost",
  "lockapp",
  "dwm",
  "csrss",
  "winlogon",
]);
// Store apps all run inside this host; each one is told apart by its window title.
const STORE_HOST = "applicationframehost";

// Browsers that also run web apps (Pinterest, WhatsApp) in windows of their own. Normal browser
// windows end their title with the browser's name; a web app's window doesn't.
const BROWSERS: Record<string, string> = {
  msedge: "microsoft edge",
  chrome: "google chrome",
  brave: "brave",
  vivaldi: "vivaldi",
};

// Names people say for an app whose program name is different.
const ALIASES: Record<string, string> = {
  "vs code": "code",
  vscode: "code",
  "visual studio code": "code",
  word: "winword",
  "microsoft word": "winword",
  powerpoint: "powerpnt",
  edge: "msedge",
  "microsoft edge": "msedge",
  "file explorer": "explorer",
  explorer: "explorer",
  "windows explorer": "explorer",
  teams: "ms-teams",
};
// Display names for programs whose file name says little.
const FRIENDLY: Record<string, string> = {
  explorer: "File Explorer",
  taskmgr: "Task Manager",
  msedge: "Microsoft Edge",
  winword: "Word",
  powerpnt: "PowerPoint",
  excel: "Excel",
  code: "Visual Studio Code",
};
// Direction marks and zero-width characters some apps put in their titles.
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const clean = (text: string): string => text.replace(INVISIBLE, "").trim();
const squash = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const MAX_CANDIDATES = 5;

const normalise = (text: string): string =>
  clean(text)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^(the|my)\s+/, "")
    .replace(/\s+(app|application|window|windows)$/, "")
    .trim();

export function programName(exePath: string): string {
  const file = exePath.split(/[\\/]/).pop() ?? "";
  return file.replace(/\.exe$/i, "").toLowerCase();
}

// "notes.txt - Notepad" → "Notepad"; "Telegram" → undefined.
function titleSuffix(title: string): string | undefined {
  const parts = clean(title).split(/\s[-–—]\s/);
  if (parts.length < 2) return undefined;
  const last = parts[parts.length - 1]?.trim();
  return last === undefined || last === "" ? undefined : last;
}

// The name of the web app in a browser's window, or undefined for a normal window. The app's name
// comes first in the title: "(3) WhatsApp - Sara" → "WhatsApp".
function webAppName(w: RawWindow): string | undefined {
  const browser = BROWSERS[programName(w.exePath)];
  const title = clean(w.title);
  if (browser === undefined || title === "") return undefined;
  if ((titleSuffix(title) ?? title).toLowerCase().startsWith(browser)) return undefined;
  const name = title
    .split(/\s[-–—]\s/)[0]
    ?.replace(/^\(\d+\+?\)\s*/, "")
    .trim();
  return name === "" ? undefined : name;
}

type Group = {
  id: string;
  windows: RawWindow[];
  names: string[];
  display: string;
  // Its name comes from a window title, so Peb says the name the user said instead.
  webApp: boolean;
};

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function groupKey(w: RawWindow): string {
  const program = programName(w.exePath);
  const webApp = webAppName(w);
  if (webApp !== undefined) return `web:${program}:${webApp.toLowerCase()}`;
  if (program === STORE_HOST) return `store:${w.title.toLowerCase()}`;
  return w.exePath !== "" ? `exe:${w.exePath.toLowerCase()}` : `pid:${String(w.pid)}`;
}

export function groupWindows(windows: readonly RawWindow[], ownPid: number): Group[] {
  const groups = new Map<string, Group>();
  for (const w of windows) {
    if (w.pid === ownPid || SHELL_CLASSES.has(w.className)) continue;
    const program = programName(w.exePath);
    if (SHELL_PROGRAMS.has(program)) continue;
    // File Explorer's desktop and taskbar are shell classes above; its folder windows count.
    const id = groupKey(w);
    const group = groups.get(id) ?? { id, windows: [], names: [], display: "", webApp: false };
    group.windows.push(w);
    groups.set(id, group);
  }
  for (const group of groups.values()) {
    const first = group.windows[0];
    if (first === undefined) continue;
    const program = programName(first.exePath);
    const names = new Set<string>();
    const webApp = webAppName(first);
    if (webApp !== undefined) {
      names.add(normalise(webApp));
      group.display = webApp;
      group.webApp = true;
    } else if (program === STORE_HOST) {
      names.add(normalise(first.title));
      group.display = clean(first.title);
    } else {
      const suffixes = group.windows
        .map((w) => titleSuffix(w.title))
        .filter((s): s is string => s !== undefined);
      if (program !== "") names.add(program);
      for (const s of suffixes) names.add(normalise(s));
      // A one-part title is often the app's name ("Claude"), but File Explorer shows the folder.
      if (suffixes.length === 0 && program !== "explorer") names.add(normalise(first.title));
      // Peb says this name and lists it under Recent, so a title is used only when it is the
      // app's own name: titles often hold a chat, a song or a document instead.
      const title = clean(first.title);
      const titleIsName = program !== "" && squash(title).includes(squash(program));
      group.display =
        FRIENDLY[program] ??
        suffixes[0] ??
        (titleIsName || program === "" ? title : capitalise(program));
      names.add(normalise(group.display));
    }
    group.names = [...names].filter((n) => n !== "");
  }
  return [...groups.values()];
}

// Exact name first, then a name starting with what was said, then one containing it. Several fits
// come back so Peb can ask which; it never guesses between them.
export function matchOpenApp(groups: readonly Group[], query: string): NameMatch<OpenApp> {
  const q = normalise(query);
  if (q === "") return { kind: "none" };
  const wanted = [q, ...(ALIASES[q] !== undefined ? [ALIASES[q]] : [])];
  const tiers = [
    (n: string, w: string) => n === w,
    (n: string, w: string) => n.startsWith(w),
    (n: string, w: string) => n.includes(w),
  ];
  for (const fits of tiers) {
    const hits = groups.filter((g) => g.names.some((n) => wanted.some((w) => fits(n, w))));
    const first = hits[0];
    if (hits.length === 1 && first !== undefined) {
      return {
        kind: "one",
        item: { name: first.webApp ? capitalise(q) : first.display, id: first.id },
      };
    }
    if (hits.length > 1) {
      return { kind: "many", names: hits.slice(0, MAX_CANDIDATES).map((g) => g.display) };
    }
  }
  return { kind: "none" };
}

export type OpenWindows = {
  find: (name: string) => NameMatch<OpenApp>;
  close: (app: OpenApp) => Promise<CloseResult>;
  focus: (app: OpenApp) => boolean;
};

export function createOpenWindows(o: {
  system: WindowSystem;
  ownPid: number;
  sleep: (ms: number) => Promise<void>;
  // How long apps get to close before Peb says one is still open.
  waitMs?: number;
}): OpenWindows {
  const waitMs = o.waitMs ?? 2000;
  const STEP = 200;
  // The app's windows as they are now: listed again on every action, never kept from a lookup.
  const windowsOf = (app: OpenApp): RawWindow[] =>
    groupWindows(o.system.list(), o.ownPid).find((g) => g.id === app.id)?.windows ?? [];

  return {
    find: (name) => matchOpenApp(groupWindows(o.system.list(), o.ownPid), name),
    close: async (app) => {
      const windows = windowsOf(app);
      for (const w of windows) o.system.close(w.handle);
      let open = windows;
      for (let waited = 0; waited < waitMs && open.length > 0; waited += STEP) {
        await o.sleep(STEP);
        open = open.filter((w) => o.system.stillOpen(w.handle));
      }
      return { closed: windows.length - open.length, stillOpen: open.length };
    },
    focus: (app) => {
      const front = windowsOf(app)[0];
      return front === undefined ? false : o.system.focus(front.handle);
    },
  };
}
