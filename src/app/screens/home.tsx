import { useState } from "react";
import { Screen } from "../components/layout";
import { greeting } from "../greeting";
import { useStore } from "../store";

const SUGGESTIONS = ["Open Downloads", "Search YouTube", "Find a file", "Set a timer"];

export function Home() {
  const { memory } = useStore();
  const [request, setRequest] = useState("");
  const [note, setNote] = useState<string | null>(null);

  // Skills arrive in phase 4; until then Peb says so plainly instead of pretending.
  const send = () => {
    if (request.trim() === "") return;
    setNote("I can't do things yet. That's coming soon.");
  };

  return (
    <Screen
      orb="large"
      titleSize="h1"
      width="normal"
      title={greeting(new Date().getHours(), memory.profile.name)}
      help={'Say "Hey Peb", or type what you need.'}
    >
      <form
        className="ask"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <label htmlFor="ask-input" className="visually-hidden">
          What do you need?
        </label>
        <input
          id="ask-input"
          className="input ask__input"
          placeholder="Open my portfolio in VS Code"
          autoComplete="off"
          maxLength={500}
          value={request}
          onChange={(event) => {
            setRequest(event.target.value);
            setNote(null);
          }}
        />
        <button type="submit" className="ask__send" aria-label="Send">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
        </button>
      </form>
      {note !== null && (
        <p className="screen__note" role="status">
          {note}
        </p>
      )}
      <div className="suggestions home__suggestions">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            className="suggestion"
            onClick={() => {
              setRequest(s);
              setNote(null);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <section className="recent" aria-label="Recent">
        <h3 className="section-label">Recent</h3>
        <p className="empty-note">Nothing yet. What I do will show up here.</p>
      </section>
    </Screen>
  );
}
