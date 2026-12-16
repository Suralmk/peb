// The skill groups shown in setup and the Skills tab, in the order of the brand screens.
export const SKILL_GROUPS = [
  { id: "open-apps", title: "Open apps", example: '"Open Spotify"' },
  {
    id: "open-folders",
    title: "Open folders and projects",
    example: '"Open portfolio in VS Code"',
  },
  { id: "links-search", title: "Links and web search", example: '"Search YouTube for lo-fi"' },
  { id: "find-files", title: "Find files", example: '"Find my CV"' },
  { id: "system-controls", title: "System controls", example: '"Volume to 30"' },
  { id: "timers", title: "Timers and reminders", example: '"Remind me in 20 minutes"' },
  { id: "media-windows", title: "Media and windows", example: '"Pause the music"' },
  { id: "work-modes", title: "Work modes", example: '"Start work mode" opens your set of apps' },
  { id: "remember", title: "Remember things", example: '"Remember that my sister is Sara"' },
] as const;

export type SkillGroupId = (typeof SKILL_GROUPS)[number]["id"];

export const SKILL_GROUP_IDS: readonly SkillGroupId[] = SKILL_GROUPS.map((g) => g.id);
