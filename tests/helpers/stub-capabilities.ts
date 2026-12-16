import type { Capabilities } from "../../src/skills/capabilities";

// Capabilities that do nothing, for tests that only care about some of them: spread this, then
// override what the test needs.
export function stubCapabilities(): Capabilities {
  return {
    apps: { find: () => Promise.resolve({ kind: "none" }), launch: () => Promise.resolve() },
    folders: { find: () => Promise.resolve({ kind: "none" }), open: () => Promise.resolve() },
    editors: { preferred: () => "vscode", open: () => Promise.resolve(true) },
    links: { open: () => Promise.resolve() },
    keys: {
      volume: () => Promise.resolve(),
      mute: () => Promise.resolve(),
      media: () => Promise.resolve(),
    },
    windows: { arrange: () => Promise.resolve(true) },
    session: { lock: () => Promise.resolve() },
    files: { find: () => Promise.resolve({ kind: "none" }), show: () => Promise.resolve() },
    timers: {
      start: (minutes, label) => Promise.resolve({ label, endsAt: minutes * 60_000 }),
      cancelAll: () => Promise.resolve(0),
    },
    modes: { find: () => ({ kind: "none" }) },
    notes: { add: () => Promise.resolve("saved") },
  };
}
