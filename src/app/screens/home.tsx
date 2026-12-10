import { useCallback, useEffect, useState } from "react";
import type { ActivityEntry } from "../../shared/activity";
import type { Exchange } from "../../shared/conversation";
import { CheckIcon, CloseIcon } from "../components/cards";
import { Screen } from "../components/layout";
import { greeting } from "../greeting";
import { peb } from "../peb";
import { useStore } from "../store";
import { timeAgo } from "../time-ago";

const SUGGESTIONS = ["Open Downloads", "Open Notepad", "Search YouTube for lo-fi"];
// Home shows the last few exchanges; older ones stay out of the way.
const SHOWN_EXCHANGES = 4;

export function Home() {
  const { memory } = useStore();
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [recent, setRecent] = useState<ActivityEntry[]>([]);

  // Spoken requests join the conversation too, so it is read again whenever the window comes back.
  const load = useCallback(() => {
    void peb.activity().then(setRecent);
    void peb.conversation().then(setExchanges);
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => {
      window.removeEventListener("focus", load);
    };
  }, [load]);

  const send = async (text: string) => {
    if (text.trim() === "" || busy) return;
    setBusy(true);
    setPending(text.trim());
    setRequest("");
    try {
      await peb.ask(text);
      load();
    } finally {
      setPending(null);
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
          }}
        />
        <button type="submit" className="ask__send" aria-label="Send" disabled={busy}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
        </button>
      </form>
      {(exchanges.length > 0 || pending !== null) && (
        <ol className="chat" aria-label="Conversation" aria-live="polite">
          {exchanges.slice(-SHOWN_EXCHANGES).map((exchange) => (
            <li key={`${exchange.at}-${exchange.you}`} className="chat__exchange">
              <p className="chat__you">{exchange.you}</p>
              <p className={exchange.peb.ok ? "chat__peb" : "chat__peb chat__peb--error"}>
                {exchange.peb.message}
              </p>
            </li>
          ))}
          {pending !== null && (
            <li className="chat__exchange">
              <p className="chat__you">{pending}</p>
              <p className="chat__peb chat__peb--working">Working on it…</p>
            </li>
          )}
        </ol>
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
