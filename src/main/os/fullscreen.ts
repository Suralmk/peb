import koffi from "koffi";

// Asks Windows whether a full-screen app, game or presentation is in front.
// Fixed function, fixed arguments: nothing from the user or the model reaches this call.
type QueryFn = (out: [number]) => number;

let query: QueryFn | undefined;

export function queryUserNotificationState(): number {
  if (query === undefined) {
    const shell32 = koffi.load("shell32.dll");
    query = shell32.func(
      "long __stdcall SHQueryUserNotificationState(_Out_ int *pquns)",
    ) as QueryFn;
  }
  const out: [number] = [0];
  const hr = query(out);
  if (hr !== 0) throw new Error(`SHQueryUserNotificationState failed: ${String(hr)}`);
  return out[0];
}
