import type { EditorId } from "../../skills/capabilities";

type EditorEnv = { localAppData: string; programFiles: string };

// Where each editor's program usually lives, per user first. Always the .exe: the `code`/`cursor`
// launchers are .cmd files, which Node can only start through a shell (never used here).
export function editorCandidates(editor: EditorId, env: EditorEnv): string[] {
  switch (editor) {
    case "vscode":
      return [
        `${env.localAppData}/Programs/Microsoft VS Code/Code.exe`,
        `${env.programFiles}/Microsoft VS Code/Code.exe`,
      ];
    case "cursor":
      return [
        `${env.localAppData}/Programs/cursor/Cursor.exe`,
        `${env.programFiles}/Cursor/Cursor.exe`,
      ];
    case "jetbrains":
      // Each JetBrains IDE installs differently; not supported yet.
      return [];
  }
}

export function findEditor(
  editor: EditorId,
  env: EditorEnv,
  exists: (path: string) => boolean,
): string | undefined {
  return editorCandidates(editor, env).find(exists);
}
