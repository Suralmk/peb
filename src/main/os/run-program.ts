import { spawn } from "node:child_process";
import type { RunProgram } from "../../providers/tts/piper-local";

// A fixed program with an argument array, never a shell. Standard input gets `input`; standard
// output is collected in memory. Killed after the time limit.
export const runProgram: RunProgram = (exe, args, input, timeoutMs) =>
  new Promise((resolve, reject) => {
    const child = spawn(exe, [...args], { shell: false, windowsHide: true });
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("program took too long"));
    }, timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new Error("program could not start", { cause: error }));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(new Uint8Array(Buffer.concat(chunks)));
      else reject(new Error(`program exited with ${String(code)}`));
    });
    child.stdin.on("error", () => undefined);
    child.stdin.end(input, "utf8");
  });
