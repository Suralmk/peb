// IPC channel names shared by main and the preloads.
export const IPC = {
  orbState: "orb:state",
  orbVisible: "orb:visible",
  orbSetInteractive: "orb:set-interactive",
  orbClick: "orb:click",
} as const;
