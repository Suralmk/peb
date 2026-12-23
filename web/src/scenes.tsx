import type { Request } from "./use-peb";

export type Act = Request & { chip?: string };
type SceneProps = { done: string | undefined };

export const OPEN: readonly Act[] = [
  {
    id: "editor",
    say: "Open my portfolio in VS Code",
    reply: "Opened portfolio in VS Code.",
  },
  { id: "cv", say: "Find my CV", reply: "Found CV.pdf. It's selected in its folder." },
  { id: "lofi", say: "Search YouTube for lo-fi", reply: "Searched YouTube for lo-fi." },
];

const WINDOWS = [
  {
    id: "editor",
    title: "portfolio, VS Code",
    rows: ["index.html", "style.css", "photos"],
    hit: 0,
  },
  { id: "cv", title: "Documents", rows: ["Contract.docx", "CV.pdf", "Invoice March.xlsx"], hit: 1 },
  {
    id: "lofi",
    title: "youtube.com, lo-fi",
    rows: ["lo-fi to work to", "lo-fi rain, 3 hours", "lo-fi piano"],
    hit: -1,
  },
] as const;

// A small desktop: three windows wait as outlines, and the one asked for opens in front.
export function OpenScene({ done }: SceneProps) {
  return (
    <div className="scene scene--open" aria-hidden="true">
      {WINDOWS.map((w) => (
        <div key={w.id} className="window" data-open={done === w.id}>
          <p className="window__title">{w.title}</p>
          <ul>
            {w.rows.map((row, i) => (
              <li key={row} data-hit={i === w.hit}>
                {row}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export const CONTROL: readonly Act[] = [
  { id: "volume", say: "Volume to 30", reply: "Volume set to 30." },
  { id: "dim", say: "Brightness to 50", reply: "Brightness set to 50%." },
  { id: "music", say: "Pause the music", reply: "Paused or played your media." },
];

function Level({ label, value }: { label: string; value: number }) {
  return (
    <div className="level">
      <span className="level__label">{label}</span>
      <span className="level__track">
        <span className="level__fill" style={{ transform: `scaleX(${String(value / 100)})` }} />
      </span>
      <span className="level__value">{value}</span>
    </div>
  );
}

export function ControlScene({ seen }: { seen: ReadonlySet<string> }) {
  const paused = seen.has("music");
  return (
    <div className="scene card" aria-hidden="true">
      <Level label="Volume" value={seen.has("volume") ? 30 : 85} />
      <Level label="Brightness" value={seen.has("dim") ? 50 : 100} />
      <div className="level">
        <span className="level__label">Music</span>
        <span className="level__song">{paused ? "Paused" : "Playing"}</span>
        <svg className="level__icon" viewBox="0 0 16 16">
          <path d={paused ? "M5 3l8 5-8 5z" : "M4 3h3v10H4zM9 3h3v10H9z"} />
        </svg>
      </div>
    </div>
  );
}

export const REMEMBER: readonly Act[] = [
  {
    id: "sister",
    say: "Remember that my sister is Sara",
    reply: "Got it. I'll remember that.",
  },
  {
    id: "mum",
    say: "Remind me in 20 minutes to call mum",
    reply: "I'll remind you to call mum in 20 minutes.",
  },
  { id: "food", say: "Remember I'm vegetarian", reply: "Got it. I'll remember that." },
];

const NOTES = [
  { id: undefined, label: "Your name", value: "Sami" },
  { id: undefined, label: "Code editor", value: "VS Code" },
  { id: "sister", label: "You told me", value: "Your sister is Sara" },
  { id: "food", label: "You told me", value: "You're vegetarian" },
  { id: "mum", label: "In 20 minutes", value: "Call mum" },
] as const;

export function RememberScene({ seen }: { seen: ReadonlySet<string> }) {
  return (
    <div className="scene card" aria-hidden="true">
      {NOTES.map((note) => (
        <div
          key={note.value}
          className="note"
          data-shown={note.id === undefined || seen.has(note.id)}
        >
          <div className="note__inner">
            <span className="note__label">{note.label}</span>
            <span className="note__value">{note.value}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
