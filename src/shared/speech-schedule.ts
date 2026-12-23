// When to play the next piece of a streamed line (seconds on the audio clock). The first waits a
// moment, so the done sound is heard first and a few pieces are in hand. The rest follow without a
// gap; if the network fell behind, the next piece starts a little later instead of in the past.
export const FIRST_PIECE_DELAY_S = 0.35;
const CATCH_UP_S = 0.1;

export const nextPieceAt = (now: number, playedUntil: number | undefined): number =>
  playedUntil === undefined
    ? now + FIRST_PIECE_DELAY_S
    : playedUntil < now
      ? now + CATCH_UP_S
      : playedUntil;
