import { openApp } from "./open-app";
import { openFolder } from "./open-folder";
import { openFolderInEditor } from "./open-folder-in-editor";
import { openLink } from "./open-link";
import type { AnySkill } from "./skill";
import { webSearch } from "./web-search";

// Every skill Peb has. Nothing outside this list can run (ADR 0002).
export const SKILLS: readonly AnySkill[] = [
  openApp,
  openFolder,
  openFolderInEditor,
  openLink,
  webSearch,
];
