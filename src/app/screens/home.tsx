import { useCallback, useEffect, useState } from "react";
import type { ActivityEntry } from "../../shared/activity";
import type { Exchange } from "../../shared/conversation";
import type { VoiceView } from "../../shared/voice";
import { CheckIcon, CloseIcon } from "../components/cards";
import { Screen } from "../components/layout";
import { greeting } from "../greeting";
import { peb } from "../peb";
import { useStore } from "../store";
import { timeAgo } from "../time-ago";
import { voiceLine } from "../voice-line";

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
  const [voice, setVoice] = useState<VoiceView>({ state: "idle", pill: null });

  // Spoken requests join the conversation too, so it is read again whenever the window comes back.
  const load = useCallback(async () => {
    const [done, said] = await Promise.all([peb.activity(), peb.conversation()]);
    setRecent(done);
    setExchanges(said);
  }, []);
  useEffect(() => {
    const refresh = () => {
      void load();
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
    };
  }, [load]);

  // Speaking, from the microphone button or the shortcut. When a request ends, the conversation is
  // read first, so its answer never shows twice.
  useEffect(() => {
    let latest = 0;
    const show = (view: VoiceView) => {
      const mine = ++latest;
      if (view.state !== "idle") {
        setVoice(view);
        return;
      }
      void load().finally(() => {
        if (mine === latest) setVoice(view);
      });
    };
    const stop = peb.onVoice(show);
    void peb.voiceView().then((view) => {
      if (latest === 0) show(view);
    });
    return () => {
      latest = -1;
      stop();
    };
  }, [load]);

  const send = async (text: string) => {
    if (text.trim() === "" || busy || voice.state !== "idle") return;
    setBusy(true);
    setPending(text.trim());
    setRequest("");
    try {
      await peb.ask(text);
      await load();
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  const now = new Date();
  const listening = voice.state === "listening";
  const spoken = voiceLine(voice, exchanges.at(-1)?.peb.message);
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
        <button
          type="button"
          className="ask__mic"
          aria-label={listening ? "Stop listening" : "Speak"}
          title={listening ? "Stop listening" : "Speak"}
          aria-pressed={listening}
          disabled={busy || voice.state === "busy"}
          onClick={() => {
            void peb.voiceToggle();
          }}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 1.75a2.25 2.25 0 0 1 2.25 2.25v3.5a2.25 2.25 0 0 1-4.5 0V4A2.25 2.25 0 0 1 8 1.75zM3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.25" />
          </svg>
        </button>
        <button
          type="submit"
          className="ask__send"
          aria-label="Send"
          disabled={busy || voice.state !== "idle"}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
        </button>
      </form>
      {(exchanges.length > 0 || pending !== null || spoken !== undefined) && (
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
          {spoken !== undefined && (
            <li className="chat__exchange">
              {spoken.you !== undefined && <p className="chat__you">{spoken.you}</p>}
              <p
                className={spoken.tone === "working" ? "chat__peb chat__peb--working" : "chat__peb"}
              >
                {spoken.peb}
              </p>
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
            disabled={busy || voice.state !== "idle"}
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
