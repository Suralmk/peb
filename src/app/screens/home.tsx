import { useCallback, useEffect, useState } from "react";
import type { ActivityEntry } from "../../shared/activity";
import { CheckIcon, CloseIcon } from "../components/cards";
import { Screen } from "../components/layout";
import { greeting } from "../greeting";
import { peb } from "../peb";
import { useStore } from "../store";
import { timeAgo } from "../time-ago";

const SUGGESTIONS = ["Open Downloads", "Open Notepad", "Search YouTube for lo-fi"];

export function Home() {
  const { memory } = useStore();
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [recent, setRecent] = useState<ActivityEntry[]>([]);

  const loadRecent = useCallback(() => {
    void peb.activity().then(setRecent);
  }, []);
  useEffect(loadRecent, [loadRecent]);

  const send = async (text: string) => {
    if (text.trim() === "" || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const answer = await peb.ask(text);
      setResult(answer);
      if (answer.ok) setRequest("");
      loadRecent();
    } finally {
      setBusy(false);
    }
  };

  const now = new Date();
  return (
    <Screen
      orb="large"
      titleSize="h1"
      width="normal"
      title={greeting(now.getHours(), memory.profile.name)}
      help={'Say "Hey Peb", or type what you need.'}
    >
      <form
        className="ask"
        onSubmit={(event) => {
          event.preventDefault();
          void send(request);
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
            setResult(null);
          }}
        />
        <button type="submit" className="ask__send" aria-label="Send" disabled={busy}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
        </button>
      </form>
      {result !== null && (
        <p
          className={result.ok ? "screen__note" : "screen__note screen__note--error"}
          role="status"
        >
          {result.message}
        </p>
      )}
      <div className="suggestions home__suggestions">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            className="suggestion"
            disabled={busy}
            onClick={() => {
              setRequest(s);
              void send(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <section className="recent" aria-label="Recent">
        <h3 className="section-label">Recent</h3>
        {recent.length === 0 ? (
          <p className="empty-note">Nothing yet. What I do will show up here.</p>
        ) : (
          <ul className="recent__list">
            {recent.map((entry) => (
              <li key={`${entry.at}-${entry.message}`} className="recent__item">
                <span className={entry.ok ? "recent__icon" : "recent__icon recent__icon--failed"}>
                  {entry.ok ? <CheckIcon /> : <CloseIcon />}
                </span>
                <span className="recent__text">{entry.message}</span>
                <span className="recent__time">{timeAgo(entry.at, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Screen>
  );
}
