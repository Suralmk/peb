// IPC channel names shared by main and the preloads.
export const IPC = {
  orbState: "orb:state",
  orbVisible: "orb:visible",
  orbLook: "orb:look",
  orbHover: "orb:hover",
  orbClick: "orb:click",
  // Voice (phase 6): main → orb
  orbPill: "orb:pill",
  orbCapture: "orb:capture",
  orbSound: "orb:sound",
  // Voice: orb → main
  orbAudio: "orb:audio",
  orbProblem: "orb:problem",
} as const;
