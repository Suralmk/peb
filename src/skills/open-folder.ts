import { folderProblem } from "./messages";
import { params, str } from "./schema";
import { defineSkill, done, failed } from "./skill";

export const openFolder = defineSkill({
  name: "open-folder",
  group: "open-folders",
  description:
    "Open a folder in File Explorer: one the user saved by name, or Downloads, Documents, Desktop, Pictures, Music or Videos.",
  examples: ["Open Downloads", "Open my portfolio folder", "Show me Documents"],
  params: params({ folder: str({ min: 1, max: 60 }) }),
  run: async ({ folder }, ctx) => {
    const found = await ctx.folders.find(folder);
    if (found.kind !== "one") return failed(folderProblem(found, folder));
    await ctx.folders.open(found.item);
    return done(`Opened ${found.item.name}.`);
  },
});
