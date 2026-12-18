import { createRequire } from "node:module";
import type { RawWindow, WindowSystem } from "./open-windows";

// The top-level windows on the taskbar, through user32, kernel32 and dwmapi with koffi (v0.3.1).
// Fixed functions and fixed arguments: the only values passed back to Windows are window
// handles Windows itself gave Peb. Bound on first use, so a missing native module can't stop Peb
// from starting (the skill then fails with a plain message).

type Fn = (...args: unknown[]) => unknown;
type KoffiLib = { func: (signature: string) => Fn };
type Koffi = { load: (lib: string) => KoffiLib };

const requireFromHere = createRequire(import.meta.url);

const GW_OWNER = 4;
const GWL_EXSTYLE = -20;
const WS_EX_TOOLWINDOW = 0x80;
const WS_EX_APPWINDOW = 0x40000;
const DWMWA_CLOAKED = 14;
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const WM_CLOSE = 0x0010;
const SW_RESTORE = 9;
const VK_MENU = 0x12;
const KEY_UP = 0x2;
// Enough for any desktop: stops a runaway walk if the list changes under it.
const MAX_WINDOWS = 2000;

export function loadWindowSystem(): WindowSystem {
  const libs = new Map<string, KoffiLib>();
  const fns = new Map<string, Fn>();
  const fn = (lib: string, signature: string): Fn => {
    const known = fns.get(signature);
    if (known !== undefined) return known;
    let loaded = libs.get(lib);
    if (loaded === undefined) {
      loaded = (requireFromHere("koffi") as Koffi).load(lib);
      libs.set(lib, loaded);
    }
    const bound = loaded.func(signature);
    fns.set(signature, bound);
    return bound;
  };
  const user32 = (signature: string): Fn => fn("user32.dll", signature);

  const nextWindow = (after: unknown): unknown =>
    user32(
      "void * __stdcall FindWindowExW(void *hWndParent, void *hWndChildAfter, const char16_t *lpszClass, const char16_t *lpszWindow)",
    )(null, after, null, null);
  const isVisible = (w: unknown): boolean =>
    Boolean(user32("bool __stdcall IsWindowVisible(void *hWnd)")(w));
  const isWindow = (w: unknown): boolean =>
    Boolean(user32("bool __stdcall IsWindow(void *hWnd)")(w));
  const owner = (w: unknown): unknown =>
    user32("void * __stdcall GetWindow(void *hWnd, uint32_t uCmd)")(w, GW_OWNER);
  const exStyle = (w: unknown): number =>
    Number(user32("intptr_t __stdcall GetWindowLongPtrW(void *hWnd, int nIndex)")(w, GWL_EXSTYLE));
  const text = (w: unknown): string => {
    const buffer = Buffer.alloc(1024);
    const length = Number(
      user32("int __stdcall GetWindowTextW(void *hWnd, _Out_ uint8_t *lpString, int nMaxCount)")(
        w,
        buffer,
        512,
      ),
    );
    return buffer.toString("utf16le", 0, Math.max(0, length) * 2);
  };
  const className = (w: unknown): string => {
    const buffer = Buffer.alloc(512);
    const length = Number(
      user32("int __stdcall GetClassNameW(void *hWnd, _Out_ uint8_t *lpClassName, int nMaxCount)")(
        w,
        buffer,
        256,
      ),
    );
    return buffer.toString("utf16le", 0, Math.max(0, length) * 2);
  };
  const processId = (w: unknown): number => {
    const out: [number] = [0];
    user32(
      "uint32_t __stdcall GetWindowThreadProcessId(void *hWnd, _Out_ uint32_t *lpdwProcessId)",
    )(w, out);
    return out[0];
  };
  const cloaked = (w: unknown): boolean => {
    try {
      const buffer = Buffer.alloc(4);
      const hr = Number(
        fn(
          "dwmapi.dll",
          "long __stdcall DwmGetWindowAttribute(void *hwnd, uint32_t dwAttribute, _Out_ uint8_t *pvAttribute, uint32_t cbAttribute)",
        )(w, DWMWA_CLOAKED, buffer, 4),
      );
      return hr === 0 && buffer.readUInt32LE(0) !== 0;
    } catch {
      return false;
    }
  };
  const exePaths = new Map<number, string>();
  const exePath = (pid: number): string => {
    const known = exePaths.get(pid);
    if (known !== undefined) return known;
    const kernel = (signature: string): Fn => fn("kernel32.dll", signature);
    const handle = kernel(
      "void * __stdcall OpenProcess(uint32_t dwDesiredAccess, bool bInheritHandle, uint32_t dwProcessId)",
    )(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
    if (handle === null) return "";
    try {
      const buffer = Buffer.alloc(2048);
      const size: [number] = [1024];
      const ok = kernel(
        "bool __stdcall QueryFullProcessImageNameW(void *hProcess, uint32_t dwFlags, _Out_ uint8_t *lpExeName, _Inout_ uint32_t *lpdwSize)",
      )(handle, 0, buffer, size);
      const path = ok === true ? buffer.toString("utf16le", 0, size[0] * 2) : "";
      exePaths.set(pid, path);
      return path;
    } finally {
      kernel("bool __stdcall CloseHandle(void *hObject)")(handle);
    }
  };

  // The windows the taskbar would show: visible, titled, not owned by another window, not a
  // tool window (unless it asks to be on the taskbar), and not cloaked (suspended Store apps).
  const onTaskbar = (w: unknown): boolean => {
    if (!isVisible(w) || text(w).trim() === "") return false;
    const style = exStyle(w);
    if ((style & WS_EX_APPWINDOW) === 0) {
      if (owner(w) !== null) return false;
      if ((style & WS_EX_TOOLWINDOW) !== 0) return false;
    }
    return !cloaked(w);
  };

  return {
    list: () => {
      exePaths.clear();
      const out: RawWindow[] = [];
      let w = nextWindow(null);
      for (let i = 0; w !== null && w !== undefined && i < MAX_WINDOWS; i += 1) {
        if (onTaskbar(w)) {
          const pid = processId(w);
          out.push({
            handle: w,
            title: text(w).trim(),
            className: className(w),
            pid,
            exePath: exePath(pid),
          });
        }
        w = nextWindow(w);
      }
      return out;
    },
    close: (w) => {
      user32(
        "bool __stdcall PostMessageW(void *hWnd, uint32_t Msg, uintptr_t wParam, intptr_t lParam)",
      )(w, WM_CLOSE, 0, 0);
    },
    stillOpen: (w) => isWindow(w) && isVisible(w),
    focus: (w) => {
      if (user32("bool __stdcall IsIconic(void *hWnd)")(w) === true) {
        user32("bool __stdcall ShowWindow(void *hWnd, int nCmdShow)")(w, SW_RESTORE);
      }
      // Windows lets a program bring another window forward only right after it sent input. A
      // held Alt key is the usual way; it is released straight after.
      const keybd = user32(
        "void __stdcall keybd_event(uint8_t bVk, uint8_t bScan, uint32_t dwFlags, uintptr_t dwExtraInfo)",
      );
      keybd(VK_MENU, 0, 0, 0);
      try {
        return Boolean(user32("bool __stdcall SetForegroundWindow(void *hWnd)")(w));
      } finally {
        keybd(VK_MENU, 0, KEY_UP, 0);
      }
    },
  };
}
