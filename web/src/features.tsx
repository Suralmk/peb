import "./site.css";
import { StrictMode, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Footer, Page, TopBar } from "./chrome";
import { Dock } from "./dock";
import { LINKS } from "./links";
import { GROUPS } from "./skills";
import { usePeb } from "./use-peb";

const MODELS = [
  {
    title: "Brain",
    text: "OpenAI, Anthropic or Gemini with your own key, or Ollama on your computer.",
  },
  { title: "Ears", text: "Whisper on your computer, or Deepgram with your own key." },
  {
    title: "Voice",
    text: "Piper on your computer, or Deepgram, ElevenLabs or MiniMax with your own key. Or keep me quiet.",
  },
] as const;

function Features() {
  const { view, play } = usePeb();
  const ground = useRef<HTMLElement>(null);

  return (
    <>
      <TopBar page="features" />
      <Page>
        <section className="intro">
          <h1>Everything I can do</h1>
          <p className="lead">
            Press a phrase to see what I'd say. You can switch any of these off in the app.
          </p>
        </section>
        <div className="skills">
          {GROUPS.map((group) => (
            <section key={group.title} className="skills__group">
              <h2>{group.title}</h2>
              <ul>
                {group.skills.map((skill) => (
                  <li key={skill.name}>
                    <button
                      type="button"
                      className="skill"
                      onClick={() => {
                        play({ id: skill.name, say: skill.say, reply: skill.reply }, true);
                      }}
                    >
                      <span className="skill__say">{skill.say}</span>
                      <span className="skill__what">{skill.what}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className="skills__group">
            <h2>Your models</h2>
            <dl className="models">
              {MODELS.map((m) => (
                <div key={m.title}>
                  <dt>{m.title}</dt>
                  <dd>{m.text}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="skills__group">
            <h2>Coming next</h2>
            <p className="next">
              Waking me with "Hey Peb" instead of a shortcut. macOS and Linux come later.
            </p>
          </section>
        </div>
        <section className="missing">
          <h2>Missing something?</h2>
          <p className="lead">Each skill is one file, so you can add your own.</p>
          <a className="button button--primary" href={LINKS.contributing}>
            Add a skill
          </a>
        </section>
      </Page>
      <Footer ground={ground} />
      <Dock view={view} ground={ground} />
    </>
  );
}

const root = document.getElementById("root");
if (root === null) throw new Error("Root element missing");
createRoot(root).render(
  <StrictMode>
    <Features />
  </StrictMode>,
);
