import type { EditorId } from "./capabilities";
import { folderProblem } from "./messages";
import { oneOf, optional, params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";

const EDITOR_NAMES: Record<EditorId, string> = {
  vscode: "VS Code",
  cursor: "Cursor",
  jetbrains: "JetBrains",
};

export const openFolderInEditor = defineSkill({
  name: "open-folder-in-editor",
  group: "open-folders",
  description: "Open a folder the user named in their code editor (VS Code or Cursor).",
  examples: ["Open my portfolio in VS Code", "Open downloads in Cursor"],
  params: params({
    folder: str({ min: 1, max: 60 }),
    editor: optional(oneOf(["vscode", "cursor"])),
  }),
  run: async ({ folder, editor }, ctx) => {
    const chosen = editor ?? ctx.editors.preferred();
    if (chosen === "none") return failed("Pick a code editor in Memory first.");
    if (chosen === "jetbrains") return failed("I can't open folders in JetBrains yet.");

    const found = await ctx.folders.find(folder);
    if (found.kind !== "one") return failed(folderProblem(found, folder));
    if (!(await ctx.editors.open(chosen, found.item))) {
      return failed(`I couldn't find ${EDITOR_NAMES[chosen]} on this computer.`);
    }
    return done(`Opened ${found.item.name} in ${EDITOR_NAMES[chosen]}.`);
  },
});
