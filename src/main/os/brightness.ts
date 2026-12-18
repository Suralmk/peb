import { execFile } from "node:child_process";

// Built-in screen brightness through Windows' WMI monitor classes (v0.3.1). Both scripts are
// fixed. The level is never written into a script: it reaches PowerShell as an environment
// variable, checked here as a whole number from 0 to 100 first. Desktop monitors don't offer
// these classes, so both calls report "not possible" there.

const READ_SCRIPT =
  "$b = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | " +
  "Select-Object -First 1; if ($null -eq $b) { exit 3 }; [Console]::Out.Write($b.CurrentBrightness)";

const SET_SCRIPT =
  "$level = [byte][int]$env:PEB_BRIGHTNESS; " +
  "$m = @(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop); " +
  "if ($m.Count -eq 0) { exit 3 }; " +
  "foreach ($x in $m) { Invoke-CimMethod -InputObject $x -MethodName WmiSetBrightness " +
  "-Arguments @{ Timeout = [uint32]1; Brightness = $level } -ErrorAction Stop | Out-Null }";

type Run = (script: string, env: Record<string, string>) => Promise<string | undefined>;

const runPowerShell: Run = (script, env) =>
  new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      { windowsHide: true, timeout: 15_000, env: { ...process.env, ...env } },
      (error, stdout) => {
        resolve(error === null ? stdout : undefined);
      },
    );
  });

export const isBrightnessLevel = (level: number): boolean =>
  Number.isInteger(level) && level >= 0 && level <= 100;

export function createBrightness(run: Run = runPowerShell) {
  return {
    brightness: async (): Promise<number | undefined> => {
      const out = await run(READ_SCRIPT, {});
      if (out === undefined) return undefined;
      const level = Number(out.trim());
      return out.trim() !== "" && isBrightnessLevel(level) ? level : undefined;
    },
    setBrightness: async (level: number): Promise<boolean> => {
      if (!isBrightnessLevel(level)) return false;
      return (await run(SET_SCRIPT, { PEB_BRIGHTNESS: String(level) })) !== undefined;
    },
  };
}
