import { createRequire } from "node:module";

// Asks Windows whether a full-screen app, game or presentation is in front.
// Fixed function, fixed arguments: nothing from the user or the model reaches this call.
// koffi is loaded on first use, not at import, so a missing native module can never stop Peb
// from starting: the call throws, the watcher treats that as "not full screen", the orb stays.

type QueryFn = (out: [number]) => number;
type Koffi = { load: (lib: string) => { func: (signature: string) => unknown } };

const requireFromHere = createRequire(import.meta.url);

function loadKoffi(): Koffi {
  return requireFromHere("koffi") as Koffi;
}

let query: QueryFn | undefined;

export function queryUserNotificationState(load: () => Koffi = loadKoffi): number {
  if (query === undefined) {
    const shell32 = load().load("shell32.dll");
    query = shell32.func(
      "long __stdcall SHQueryUserNotificationState(_Out_ int *pquns)",
    ) as QueryFn;
  }
  const out: [number] = [0];
  const hr = query(out);
  if (hr !== 0) throw new Error(`SHQueryUserNotificationState failed: ${String(hr)}`);
  return out[0];
}
