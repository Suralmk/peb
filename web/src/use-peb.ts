import { useCallback, useEffect, useRef, useState } from "react";

export type Request = { id: string; say: string; reply: string };
type Phase = "awake" | "listening" | "working" | "done";
// The pill keeps its last words while it fades out (`shown` false).
// `pressed` is true when a visitor asked for it, so only those are read out by screen readers.
export type PebView = { phase: Phase; pill: string; shown: boolean; pressed: boolean };

const WORD_MS = 150;
export const AWAKE: PebView = { phase: "awake", pill: "", shown: false, pressed: false };
const toRest = (v: PebView): PebView => ({ ...AWAKE, pill: v.pill });

// Acts out one spoken request the way the desktop orb does: listening, the words as they are
// said, working, then the check with Peb's answer. A new request replaces the one before it.
export function usePeb() {
  const [view, setView] = useState<PebView>(AWAKE);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const rest = useCallback(() => {
    stop();
    setView(toRest);
  }, [stop]);

  const play = useCallback(
    (request: Request, pressed: boolean, onDone?: () => void) => {
      stop();
      const at = (ms: number, fn: () => void) => {
        timers.current.push(setTimeout(fn, ms));
      };
      const words = request.say.split(" ");
      setView({ phase: "listening", pill: "Listening…", shown: true, pressed });
      words.forEach((_, i) => {
        at(550 + i * WORD_MS, () => {
          setView({
            phase: "listening",
            pill: words.slice(0, i + 1).join(" "),
            shown: true,
            pressed,
          });
        });
      });
      const said = 550 + words.length * WORD_MS + 350;
      at(said, () => {
        setView({ phase: "working", pill: request.say, shown: true, pressed });
      });
      at(said + 750, () => {
        setView({ phase: "done", pill: request.reply, shown: true, pressed });
        onDone?.();
      });
      at(said + 4000, () => {
        setView(toRest);
      });
    },
    [stop],
  );

  useEffect(() => stop, [stop]);
  return { view, play, rest };
}
