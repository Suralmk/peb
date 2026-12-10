import { execFile } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

// Unpacks named members of a zip into a folder, flat, with Windows' own tar (bsdtar, built into
// Windows 10 and 11). A fixed program and an argument array, never a shell; the member names
// are Peb's own constants and the zip's checksum was checked before this runs.
export function unzip(zip: string, members: readonly string[], toDir: string): Promise<void> {
  mkdirSync(toDir, { recursive: true });
  const tar = join(process.env["SystemRoot"] ?? "C:\\Windows", "System32", "tar.exe");
  const args = ["-xf", zip, "-C", toDir, "--strip-components", "1", ...members];
  return new Promise((resolve, reject) => {
    execFile(tar, args, { windowsHide: true, timeout: 60_000 }, (error) => {
      if (error) reject(new Error("tar could not unpack the zip", { cause: error }));
      else resolve();
    });
  });
}
