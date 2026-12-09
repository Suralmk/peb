// IPC channel names shared by main and the preloads.
export const IPC = {
  orbState: "orb:state",
  orbVisible: "orb:visible",
  orbLook: "orb:look",
  orbHover: "orb:hover",
  orbClick: "orb:click",
} as const;
