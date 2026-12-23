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
  // Spoken answers (v0.2.0): main → orb, then orb → main when a line has finished playing.
  orbSpeak: "orb:speak",
  // A streamed line (v0.3.2), piece by piece.
  orbSpeakPiece: "orb:speak-piece",
  orbSpeakStop: "orb:speak-stop",
  orbSpoken: "orb:spoken",
  // Live ears: the sentence in small pieces while it is said.
  orbAudioChunk: "orb:audio-chunk",
  // Voice: orb → main
  orbAudio: "orb:audio",
  orbProblem: "orb:problem",
} as const;
