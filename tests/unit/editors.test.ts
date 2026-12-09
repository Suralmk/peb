import { describe, expect, it } from "vitest";
import { editorCandidates, findEditor } from "../../src/main/capabilities/editors";

const env = { localAppData: "C:/Users/you/AppData/Local", programFiles: "C:/Program Files" };

describe("findEditor", () => {
  it("looks in the per-user folder first, then Program Files", () => {
    expect(editorCandidates("vscode", env)).toEqual([
      "C:/Users/you/AppData/Local/Programs/Microsoft VS Code/Code.exe",
      "C:/Program Files/Microsoft VS Code/Code.exe",
    ]);
  });

  it("returns the first one that exists", () => {
    const exists = (p: string) => p.startsWith("C:/Program Files");
    expect(findEditor("cursor", env, exists)).toBe("C:/Program Files/Cursor/Cursor.exe");
  });

  it("never uses a .cmd launcher", () => {
    for (const id of ["vscode", "cursor", "jetbrains"] as const) {
      expect(editorCandidates(id, env).every((p) => p.endsWith(".exe"))).toBe(true);
    }
  });

  it("returns nothing when the editor is not installed, and for JetBrains", () => {
    expect(findEditor("vscode", env, () => false)).toBeUndefined();
    expect(findEditor("jetbrains", env, () => true)).toBeUndefined();
  });
});
