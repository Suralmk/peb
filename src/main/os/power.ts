import { createRequire } from "node:module";
import type { BatteryStatus } from "../../skills/capabilities";

// Battery level through kernel32's GetSystemPowerStatus with koffi (v0.3.1). Fixed function, no
// arguments from the user or the model.

const NO_BATTERY = 128;
const UNKNOWN = 255;
const UNKNOWN_TIME = 0xffffffff;

// SYSTEM_POWER_STATUS: ACLineStatus, BatteryFlag, BatteryLifePercent, SystemStatusFlag (bytes),
// then BatteryLifeTime and BatteryFullLifeTime (seconds, uint32).
export function parsePowerStatus(bytes: Buffer): BatteryStatus {
  const acLine = bytes.readUInt8(0);
  const flag = bytes.readUInt8(1);
  const percent = bytes.readUInt8(2);
  const seconds = bytes.readUInt32LE(4);
  if (flag !== UNKNOWN && (flag & NO_BATTERY) !== 0) return { kind: "none" };
  if (percent === UNKNOWN || percent > 100) return { kind: "unknown" };
  const pluggedIn = acLine === 1;
  return !pluggedIn && seconds !== UNKNOWN_TIME
    ? { kind: "battery", percent, pluggedIn, minutesLeft: Math.round(seconds / 60) }
    : { kind: "battery", percent, pluggedIn };
}

type KoffiLib = { func: (signature: string) => (...args: unknown[]) => unknown };
type Koffi = { load: (lib: string) => KoffiLib };
const requireFromHere = createRequire(import.meta.url);

let query: ((...args: unknown[]) => unknown) | undefined;

export function readBattery(): BatteryStatus {
  try {
    query ??= (requireFromHere("koffi") as Koffi)
      .load("kernel32.dll")
      .func("bool __stdcall GetSystemPowerStatus(_Out_ uint8_t *lpSystemPowerStatus)");
    const bytes = Buffer.alloc(12);
    return query(bytes) === true ? parsePowerStatus(bytes) : { kind: "unknown" };
  } catch {
    return { kind: "unknown" };
  }
}
