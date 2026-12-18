import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ScreenshotSaved } from "../../skills/capabilities";

// Saves every screen as a PNG in Pictures\Screenshots (v0.3.1). The orb steps out of the picture
// while it is taken.

export type ScreenImage = { png: () => Buffer; empty: boolean };

export function screenshotName(at: Date, index: number, count: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp =
    `${String(at.getFullYear())}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ` +
    `${pad(at.getHours())}-${pad(at.getMinutes())}-${pad(at.getSeconds())}`;
  return count > 1 ? `Peb ${stamp} (${String(index + 1)}).png` : `Peb ${stamp}.png`;
}

export async function saveScreenshots(o: {
  pictures: string;
  now: Date;
  hideOrb: (hidden: boolean) => void;
  capture: () => Promise<ScreenImage[]>;
  sleep: (ms: number) => Promise<void>;
}): Promise<ScreenshotSaved | undefined> {
  o.hideOrb(true);
  let images: ScreenImage[];
  try {
    // One frame for the orb to leave the screen.
    await o.sleep(120);
    images = (await o.capture()).filter((i) => !i.empty);
  } catch {
    return undefined;
  } finally {
    o.hideOrb(false);
  }
  if (images.length === 0) return undefined;
  const folder = join(o.pictures, "Screenshots");
  try {
    await mkdir(folder, { recursive: true });
    await Promise.all(
      images.map((image, i) =>
        writeFile(join(folder, screenshotName(o.now, i, images.length)), image.png()),
      ),
    );
  } catch {
    return undefined;
  }
  return { files: images.length, folder: "your Screenshots folder in Pictures" };
}
