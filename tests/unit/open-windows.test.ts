import { describe, expect, it } from "vitest";
import {
  createOpenWindows,
  groupWindows,
  matchOpenApp,
  programName,
  type RawWindow,
  type WindowSystem,
} from "../../src/main/os/open-windows";

const OWN_PID = 1;
const win = (handle: string, title: string, exePath: string, pid = 10, className = "App") => ({
  handle,
  title,
  className,
  pid,
  exePath,
});

const DESKTOP: RawWindow[] = [
  win("tg", "Telegram", "C:\\Apps\\Telegram\\Telegram.exe", 10),
  win("ch1", "Peb - Google Chrome", "C:\\Program Files\\Google\\Chrome\\chrome.exe", 11),
  win("ch2", "Inbox – Google Chrome", "C:\\Program Files\\Google\\Chrome\\chrome.exe", 11),
  win("code", "app.ts - peb - Visual Studio Code", "C:\\VS\\Code.exe", 12),
  win("calc", "Calculator", "C:\\Windows\\System32\\ApplicationFrameHost.exe", 13),
  win("photos", "Photos", "C:\\Windows\\System32\\ApplicationFrameHost.exe", 13),
  win("files", "Downloads", "C:\\Windows\\explorer.exe", 14, "CabinetWClass"),
  win("task", "", "C:\\Windows\\explorer.exe", 14, "Shell_TrayWnd"),
  win("search", "Search", "C:\\Windows\\SearchHost.exe", 15),
  win("peb", "Peb", "C:\\Peb\\Peb.exe", OWN_PID),
  win("np", "notes.txt - Notepad", "C:\\Windows\\notepad.exe", 16),
];

const find = (query: string) => matchOpenApp(groupWindows(DESKTOP, OWN_PID), query);

describe("open windows", () => {
  it("reads the program name from its path", () => {
    expect(programName("C:\\Program Files\\Google\\Chrome\\chrome.exe")).toBe("chrome");
    expect(programName("")).toBe("");
  });

  it("finds an app by its program name, its title, or a common name for it", () => {
    expect(find("Telegram")).toMatchObject({ kind: "one", item: { name: "Telegram" } });
    expect(find("chrome")).toMatchObject({ kind: "one", item: { name: "Google Chrome" } });
    expect(find("google chrome")).toMatchObject({ kind: "one", item: { name: "Google Chrome" } });
    expect(find("VS Code")).toMatchObject({ kind: "one", item: { name: "Visual Studio Code" } });
    expect(find("the notepad app")).toMatchObject({ kind: "one", item: { name: "Notepad" } });
    expect(find("calculator")).toMatchObject({ kind: "one", item: { name: "Calculator" } });
    expect(find("File Explorer")).toMatchObject({ kind: "one", item: { name: "File Explorer" } });
  });

  it("never says a chat or song title as the app's name", () => {
    const apps = groupWindows(
      [
        win("tg", "\u200eSara (3)", "C:\\Apps\\Telegram\\Telegram.exe", 30),
        win("cl", "Claude", "C:\\Apps\\Claude\\claude.exe", 31),
        win("tm", "Task Manager", "C:\\Windows\\System32\\Taskmgr.exe", 32),
      ],
      OWN_PID,
    );
    expect(apps.map((a) => a.display)).toEqual(["Telegram", "Claude", "Task Manager"]);
    expect(matchOpenApp(apps, "telegram")).toMatchObject({ item: { name: "Telegram" } });
    expect(matchOpenApp(apps, "task manager")).toMatchObject({ item: { name: "Task Manager" } });
  });

  it("never offers Peb itself or parts of Windows", () => {
    expect(find("peb")).toEqual({ kind: "none" });
    expect(find("search")).toEqual({ kind: "none" });
    const names = groupWindows(DESKTOP, OWN_PID).map((g) => g.display);
    expect(names).not.toContain("Peb");
    expect(names).toHaveLength(7);
  });

  it("asks which one when a name fits several apps", () => {
    const many = matchOpenApp(
      groupWindows(
        [
          win("a", "Notes", "C:\\a\\notes.exe", 20),
          win("b", "Notes Pro", "C:\\b\\notespro.exe", 21),
        ],
        OWN_PID,
      ),
      "note",
    );
    expect(many).toEqual({ kind: "many", names: ["Notes", "Notes Pro"] });
  });

  it("closes every window of the app and reports what is still open", async () => {
    const closed: unknown[] = [];
    let open = new Set(["ch1", "ch2", "tg"]);
    const system: WindowSystem = {
      list: () =>
        DESKTOP.filter(
          (w) =>
            w.className !== "App" ||
            open.has(String(w.handle)) ||
            !["ch1", "ch2", "tg"].includes(String(w.handle)),
        ),
      close: (h) => {
        closed.push(h);
        // Chrome closes; its second window asks something and stays.
        if (h === "ch1") open = new Set([...open].filter((x) => x !== "ch1"));
      },
      focus: () => true,
      stillOpen: (h) => open.has(String(h)),
    };
    const windows = createOpenWindows({
      system,
      ownPid: OWN_PID,
      sleep: () => Promise.resolve(),
      waitMs: 400,
    });
    const chrome = windows.find("chrome");
    if (chrome.kind !== "one") throw new Error("expected one");
    expect(await windows.close(chrome.item)).toEqual({ closed: 1, stillOpen: 1 });
    expect(closed).toEqual(["ch1", "ch2"]);
  });

  it("focuses the front-most window of the app", () => {
    const focused: unknown[] = [];
    const system: WindowSystem = {
      list: () => DESKTOP,
      close: () => undefined,
      focus: (h) => {
        focused.push(h);
        return true;
      },
      stillOpen: () => true,
    };
    const windows = createOpenWindows({ system, ownPid: OWN_PID, sleep: () => Promise.resolve() });
    const chrome = windows.find("chrome");
    if (chrome.kind !== "one") throw new Error("expected one");
    expect(windows.focus(chrome.item)).toBe(true);
    expect(focused).toEqual(["ch1"]);
    expect(windows.focus({ name: "Gone", id: "exe:gone" })).toBe(false);
  });
});
