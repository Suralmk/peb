import "./orb.css";
import { playDoneSound } from "./done-sound";
import { createHoverReport } from "./hover-report";
import { createListener } from "./listen";
import { createSpeechPlayer } from "./speech";
import { peb } from "./peb";
import type { Settings } from "../shared/settings";

const orb = document.querySelector<HTMLElement>(".orb");
const core = document.querySelector<HTMLElement>(".orb__core");
const pill = document.querySelector<HTMLElement>(".pill");
const pillText = document.querySelector<HTMLElement>(".pill__text");
const bars = Array.from(document.querySelectorAll<HTMLElement>(".pill__wave span"));
if (orb === null || core === null || pill === null || pillText === null) {
  throw new Error("Orb markup missing");
}

let doneSound: Settings["doneSound"] = "chime";
peb.orb.onSound((sound) => {
  doneSound = sound;
});

peb.orb.onState((state) => {
  if (state === "done" && orb.dataset["state"] !== "done") playDoneSound(doneSound);
  orb.dataset["state"] = state;
});
peb.orb.onLook((look) => {
  orb.dataset["size"] = look.size;
  orb.dataset["glow"] = look.glow;
  orb.dataset["idle"] = look.idle;
  orb.dataset["position"] = look.position;
});
peb.orb.onVisible((visible) => {
  orb.dataset["visible"] = String(visible);
});

// The pill grows with the text up to the column limit, then drops words from the start.
const MAX_CHARS = 64;
const fit = (text: string): string =>
  text.length <= MAX_CHARS ? text : `…${text.slice(text.length - MAX_CHARS + 1)}`;

peb.orb.onPill((next) => {
  if (next === null) {
    pill.dataset["shown"] = "false";
    return;
  }
  pill.dataset["mode"] = next.mode;
  pillText.textContent = fit(next.text);
  pill.dataset["shown"] = "true";
});

// The waveform follows the microphone's loudness while listening.
const showLevel = (rms: number): void => {
  const level = Math.min(1, rms * 12);
  bars.forEach((bar, i) => {
    const shape = 0.45 + 0.55 * Math.sin(((i + 1) / (bars.length + 1)) * Math.PI);
    bar.style.setProperty("--bar", (0.15 + level * shape * (0.7 + Math.random() * 0.3)).toFixed(2));
  });
};

const listener = createListener({
  onLevel: showLevel,
  onAudio: (samples) => {
    peb.orb.audio(samples);
  },
  onChunk: (samples) => {
    peb.orb.audioChunk(samples);
  },
  onProblem: (problem) => {
    peb.orb.problem(problem);
  },
});
// Spoken answers. Listening again stops Peb mid-sentence.
const speech = createSpeechPlayer((id) => {
  peb.orb.spoken(id);
});
peb.orb.onSpeak((line) => {
  void speech.play(line.id, line.audio);
});
peb.orb.onSpeakStop(speech.stop);

peb.orb.onCapture((command) => {
  if (command === "start") listener.start();
  else listener.stop();
});

// The core is the only part that takes the mouse; everything else lets clicks through. The page
// only reports the mouse arriving: Windows sends a false "leave" once the window takes clicks, so
// the main process watches the real cursor to know when it has gone. Moves report too, so the
// orb still takes clicks after it was hidden with the mouse on it (see hover-report.ts).
const hoverReport = createHoverReport(() => {
  const r = core.getBoundingClientRect();
  peb.orb.hover({ x: r.x, y: r.y, width: r.width, height: r.height });
});
core.addEventListener("pointerenter", hoverReport.enter);
core.addEventListener("pointermove", hoverReport.move);
core.addEventListener("click", () => {
  peb.orb.click();
});
