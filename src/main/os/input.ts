import { createRequire } from "node:module";
import type { Capabilities, MediaAction, WindowAction } from "../../skills/capabilities";

// Volume, media keys, window arranging and locking (phase 8), through user32 with koffi.
// Fixed virtual-key codes and fixed commands only: nothing from the user or the model is passed
// to Windows except the choice between these.

export const VK = {
  VOLUME_MUTE: 0xad,
  VOLUME_DOWN: 0xae,
  VOLUME_UP: 0xaf,
  MEDIA_NEXT: 0xb0,
  MEDIA_PREV: 0xb1,
  MEDIA_STOP: 0xb2,
  MEDIA_PLAY_PAUSE: 0xb3,
  LWIN: 0x5b,
  LEFT: 0x25,
  RIGHT: 0x27,
  D: 0x44,
} as const;

const EXTENDED = 0x1;
const KEY_UP = 0x2;
// Keys Windows treats as extended (no scan-code ambiguity): everything here except letters.
const isExtended = (vk: number): boolean => vk !== VK.D;

const MEDIA: Record<MediaAction, number> = {
  "play-pause": VK.MEDIA_PLAY_PAUSE,
  next: VK.MEDIA_NEXT,
  previous: VK.MEDIA_PREV,
  stop: VK.MEDIA_STOP,
};

// ShowWindow commands.
const SHOW: Partial<Record<WindowAction, number>> = { minimize: 6, maximize: 3, restore: 9 };
const COMBO: Partial<Record<WindowAction, number[]>> = {
  "snap-left": [VK.LWIN, VK.LEFT],
  "snap-right": [VK.LWIN, VK.RIGHT],
  "show-desktop": [VK.LWIN, VK.D],
};
// The desktop and the taskbar: never "the window in front" to arrange.
const SHELL_CLASSES = new Set(["Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd"]);

export type User32 = {
  keybd: (vk: number, flags: number) => void;
  foreground: () => unknown;
  className: (window: unknown) => string;
  show: (window: unknown, command: number) => boolean;
  lock: () => boolean;
};

export function createInput(user32: User32): Pick<Capabilities, "keys" | "windows" | "session"> {
  const flags = (vk: number, up: boolean): number =>
    (isExtended(vk) ? EXTENDED : 0) | (up ? KEY_UP : 0);
  const press = (vk: number, times = 1): void => {
    for (let i = 0; i < times; i += 1) {
      user32.keybd(vk, flags(vk, false));
      user32.keybd(vk, flags(vk, true));
    }
  };
  const combo = (keys: readonly number[]): void => {
    for (const vk of keys) user32.keybd(vk, flags(vk, false));
    for (const vk of [...keys].reverse()) user32.keybd(vk, flags(vk, true));
  };

  return {
    keys: {
      volume: (direction, steps) => {
        press(direction === "up" ? VK.VOLUME_UP : VK.VOLUME_DOWN, steps);
        return Promise.resolve();
      },
      mute: () => {
        press(VK.VOLUME_MUTE);
        return Promise.resolve();
      },
      media: (action) => {
        press(MEDIA[action]);
        return Promise.resolve();
      },
    },
    windows: {
      arrange: (action) => {
        if (action === "show-desktop") {
          combo(COMBO["show-desktop"] ?? []);
          return Promise.resolve(true);
        }
        const window = user32.foreground();
        if (window === null || window === undefined) return Promise.resolve(false);
        if (SHELL_CLASSES.has(user32.className(window))) return Promise.resolve(false);
        const show = SHOW[action];
        if (show !== undefined) user32.show(window, show);
        else combo(COMBO[action] ?? []);
        return Promise.resolve(true);
      },
    },
    session: {
      lock: () => {
        if (!user32.lock()) return Promise.reject(new Error("LockWorkStation failed"));
        return Promise.resolve();
      },
    },
  };
}

type KoffiLib = { func: (signature: string) => (...args: unknown[]) => unknown };
type Koffi = { load: (lib: string) => KoffiLib };

const requireFromHere = createRequire(import.meta.url);

// The real user32 functions, bound on first use so a missing native module can't stop Peb from
// starting (the skill then fails with a plain message).
export function loadUser32(): User32 {
  let lib: KoffiLib | undefined;
  const fn = (signature: string) => {
    lib ??= (requireFromHere("koffi") as Koffi).load("user32.dll");
    return lib.func(signature);
  };
  let keybd: ((...a: unknown[]) => unknown) | undefined;
  let foreground: ((...a: unknown[]) => unknown) | undefined;
  let className: ((...a: unknown[]) => unknown) | undefined;
  let show: ((...a: unknown[]) => unknown) | undefined;
  let lock: ((...a: unknown[]) => unknown) | undefined;
  return {
    keybd: (vk, flags) => {
      keybd ??= fn(
        "void __stdcall keybd_event(uint8_t bVk, uint8_t bScan, uint32_t dwFlags, uintptr_t dwExtraInfo)",
      );
      keybd(vk, 0, flags, 0);
    },
    foreground: () => {
      foreground ??= fn("void * __stdcall GetForegroundWindow()");
      return foreground();
    },
    className: (window) => {
      className ??= fn(
        "int __stdcall GetClassNameW(void *hWnd, _Out_ uint8_t *lpClassName, int nMaxCount)",
      );
      const buffer = Buffer.alloc(512);
      const length = Number(className(window, buffer, 256));
      return buffer.toString("utf16le", 0, Math.max(0, length) * 2);
    },
    show: (window, command) => {
      show ??= fn("bool __stdcall ShowWindow(void *hWnd, int nCmdShow)");
      return Boolean(show(window, command));
    },
    lock: () => {
      lock ??= fn("bool __stdcall LockWorkStation()");
      return Boolean(lock());
    },
  };
}
