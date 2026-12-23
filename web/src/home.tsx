import "./site.css";
import { StrictMode, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { DownloadButton, Footer, GitHubIcon, Page, TopBar } from "./chrome";
import { Dock } from "./dock";
import { LINKS } from "./links";
import {
  CONTROL,
  ControlScene,
  OPEN,
  OpenScene,
  REMEMBER,
  RememberScene,
  type Act,
} from "./scenes";
import { usePeb } from "./use-peb";

const HERO: readonly Act[] = [
  { id: "h1", say: "Open Spotify", reply: "Opened Spotify." },
  { id: "h2", say: "Find my CV", reply: "Found CV.pdf. It's selected in its folder." },
  { id: "h3", say: "Volume to 30", reply: "Volume set to 30." },
  { id: "h4", say: "Remind me in 20 minutes", reply: "Timer set for 20 minutes." },
];
const HERO_EVERY_MS = 7500;

const ACTS: Record<string, readonly Act[]> = {
  open: OPEN,
  control: CONTROL,
  remember: REMEMBER,
};

function Home() {
  const { view, play, rest } = usePeb();
  const hero = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLElement>(null);
  const [active, setActive] = useState("hero");
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [opened, setOpened] = useState<string>();
  const played = useRef(new Set<string>());

  const act = useCallback(
    (a: Act, pressed: boolean) => {
      play(a, pressed, () => {
        setSeen((before) => new Set(before).add(a.id));
        if (OPEN.includes(a)) setOpened(a.id);
      });
    },
    [play],
  );

  // The section in the middle of the window is the one Peb is in.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((e) => e.isIntersecting);
        // None in the middle: the footer, where Peb just stands.
        setActive(entry?.target.id ?? "footer");
      },
      { rootMargin: "-45% 0px -54% 0px" },
    );
    document.querySelectorAll("main > section").forEach((s) => {
      observer.observe(s);
    });
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (active === "hero") {
      let next = 0;
      const turn = () => {
        const a = HERO[next % HERO.length];
        next += 1;
        if (a && !document.hidden) play(a, false);
      };
      const first = setTimeout(turn, 1200);
      const every = setInterval(turn, HERO_EVERY_MS);
      return () => {
        clearTimeout(first);
        clearInterval(every);
        rest();
      };
    }
    // Each section is acted out once, the first time it is reached.
    const first = ACTS[active]?.[0];
    if (first === undefined || played.current.has(active)) return rest;
    const wait = setTimeout(() => {
      played.current.add(active);
      act(first, false);
    }, 250);
    return () => {
      clearTimeout(wait);
      rest();
    };
  }, [active, act, play, rest]);

  const section = (id: string, title: string, text: string, scene: ReactNode) => (
    <section id={id} className="feature" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      <p className="lead">{text}</p>
      {scene}
      <div className="asks" role="group" aria-label="Try saying">
        {ACTS[id]?.map((a) => (
          <button
            key={a.id}
            type="button"
            className="ask"
            onClick={() => {
              act(a, true);
            }}
          >
            {a.say}
          </button>
        ))}
      </div>
    </section>
  );

  return (
    <>
      <TopBar page="home" />
      <Page>
        <section id="hero" className="hero">
          <div ref={hero}>
            <h1>Say it. I'll do it.</h1>
            <p className="lead">
              I'm Peb, a free voice assistant for Windows. I wait just above your taskbar, ready to
              open apps, find files and handle small tasks.
            </p>
            <div className="actions">
              <DownloadButton />
              <a className="button button--outline" href={LINKS.repo}>
                <GitHubIcon />
                View on GitHub
              </a>
            </div>
          </div>
        </section>
        {section(
          "open",
          "I open and find things",
          "Apps, projects, files and searches. Ask the way you'd ask a person.",
          <OpenScene done={opened} />,
        )}
        {section(
          "control",
          "I handle the small stuff",
          "Sound, screen, music and windows, while your hands stay on your work.",
          <ControlScene seen={seen} />,
        )}
        {section(
          "remember",
          "I remember what you tell me",
          "It's saved on your computer. If you pick a cloud AI, I tell you first what gets sent to it.",
          <RememberScene seen={seen} />,
        )}
        <section id="get" className="get" aria-labelledby="get-title">
          <h2 id="get-title">Ready in three steps</h2>
          <ol className="steps">
            <li>
              <h3>Install me</h3>
              <p>I'm not signed yet, so Windows may warn you. Choose More info, then Run anyway.</p>
            </li>
            <li>
              <h3>Pick your models</h3>
              <p>
                Bring your own OpenAI, Anthropic or Gemini key, or run Ollama and Whisper on your
                computer.
              </p>
            </li>
            <li>
              <h3>Talk to me</h3>
              <p>
                Press <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>Space</kbd> and say what you need. You can
                type it too.
              </p>
            </li>
          </ol>
          <DownloadButton />
          <p className="fine">Free and open source. For 64-bit Windows 10 and 11.</p>
        </section>
      </Page>
      <Footer ground={ground} />
      <Dock view={view} hero={hero} ground={ground} />
    </>
  );
}

const root = document.getElementById("root");
if (root === null) throw new Error("Root element missing");
createRoot(root).render(
  <StrictMode>
    <Home />
  </StrictMode>,
);
