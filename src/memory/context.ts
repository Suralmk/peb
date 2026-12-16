import type { Memory } from "../shared/memory";

// What the brain is told about the user with each request (v0.3.0), so answers are personal:
// the date and time here, their name, what they wrote about themselves, what they asked Peb to
// remember, and the names (never the paths) of their saved folders and work modes. All of it is
// shown and editable in Memory; the Memory screen and the provider note say it is sent.
export function personalContext(memory: Memory, now: Date): string {
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const lines = [`It is ${date}, ${time} on the user's computer.`];

  const { name, about } = memory.profile;
  if (name.trim() !== "") lines.push(`The user's name is ${name.trim()}.`);
  if (about.trim() !== "") lines.push(`What the user says about themselves: ${about.trim()}`);
  if (memory.notes.length > 0) {
    lines.push("Things the user asked you to remember:");
    for (const note of memory.notes) lines.push(`- ${note.text}`);
  }
  if (memory.folders.length > 0) {
    lines.push(`The user's saved folders: ${memory.folders.map((f) => f.name).join(", ")}.`);
  }
  if (memory.modes.length > 0) {
    lines.push(`The user's work modes: ${memory.modes.map((m) => m.name).join(", ")}.`);
  }
  lines.push("Use this to make your answers personal when it helps. Don't recite it unless asked.");
  return lines.join("\n");
}
