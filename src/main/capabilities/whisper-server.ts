import { fail, ok, type Result } from "../../shared/result";

export const WHISPER_MESSAGES = {
  missing: "I need the Whisper files first. See models/README.md for where they go.",
  notStarted: "Whisper didn't start. Try again in a moment.",
} as const;

export type ServerProcess = { kill: () => void; onExit: (fn: () => void) => void };

export type WhisperServerDeps = {
  files: () => { exe: string; model: string };
  exists: (path: string) => boolean;
  freePort: () => Promise<number>;
  threads: () => number;
  // A fixed program with an argument array: no shell, no command string.
  spawn: (exe: string, args: string[]) => ServerProcess;
  // Does the server answer on this URL yet?
  probe: (url: string) => Promise<boolean>;
  wait: (ms: number) => Promise<void>;
  readyTimeoutMs?: number;
};

const PROBE_EVERY_MS = 250;
// Loading the model takes a few seconds on a slow PC.
const READY_TIMEOUT_MS = 30_000;

export function whisperServerArgs(model: string, port: number, threads: number): string[] {
  return [
    "-m",
    model,
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "-l",
    "en",
    "-t",
    String(threads),
  ];
}

// whisper.cpp's server, started on first use (so it uses no memory until then), kept running,
// and stopped when Peb quits. It listens on 127.0.0.1 only.
export function createWhisperServer(d: WhisperServerDeps): {
  url: () => Promise<Result<string>>;
  stop: () => void;
} {
  let running: { process: ServerProcess; url: string } | undefined;
  let starting: Promise<Result<string>> | undefined;

  const start = async (): Promise<Result<string>> => {
    const { exe, model } = d.files();
    if (!d.exists(exe) || !d.exists(model)) return fail(WHISPER_MESSAGES.missing);
    const port = await d.freePort();
    const url = `http://127.0.0.1:${String(port)}`;
    let process: ServerProcess;
    try {
      process = d.spawn(exe, whisperServerArgs(model, port, d.threads()));
    } catch {
      return fail(WHISPER_MESSAGES.notStarted);
    }
    // An object, so the check below sees changes made by the exit handler.
    const status = { exited: false };
    process.onExit(() => {
      status.exited = true;
      if (running?.process === process) running = undefined;
    });

    const limit = d.readyTimeoutMs ?? READY_TIMEOUT_MS;
    for (let waited = 0; waited < limit && !status.exited; waited += PROBE_EVERY_MS) {
      if (await d.probe(url)) {
        running = { process, url };
        return ok(url);
      }
      await d.wait(PROBE_EVERY_MS);
    }
    process.kill();
    return fail(WHISPER_MESSAGES.notStarted);
  };

  return {
    url: () => {
      if (running !== undefined) return Promise.resolve(ok(running.url));
      starting ??= start().finally(() => {
        starting = undefined;
      });
      return starting;
    },
    stop: () => {
      running?.process.kill();
      running = undefined;
    },
  };
}
