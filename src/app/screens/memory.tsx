import { useState, type ReactNode } from "react";
import { DEFAULT_MEMORY, type Editor } from "../../shared/memory";
import { Button } from "../components/button";
import { CloseIcon, GlassCard, SectionLabel, ToggleCard } from "../components/cards";
import { Screen } from "../components/layout";
import { Select } from "../components/select";
import { Switch } from "../components/switch";
import { useAddFolder } from "../onboarding/onboarding";
import { EDITOR_OPTIONS } from "../options";
import { useStore } from "../store";

const editorLabel = (editor: Editor): string =>
  EDITOR_OPTIONS.find((o) => o.value === editor)?.label ?? editor;

// One memory row: label, value, Edit and remove. Editing happens in place.
function MemoryRow({
  label,
  value,
  mono = false,
  editor,
  onRemove,
  removeLabel,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  editor?: (done: () => void) => ReactNode;
  onRemove?: (() => void) | undefined;
  removeLabel: string;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="memory-row">
      <div className="memory-row__label">{label}</div>
      <div className={mono ? "memory-row__value mono" : "memory-row__value"}>
        {editing && editor !== undefined
          ? editor(() => {
              setEditing(false);
            })
          : value}
      </div>
      {editor !== undefined && !editing ? (
        <Button
          variant="link"
          className="memory-row__edit"
          aria-label={`Edit ${label}`}
          onClick={() => {
            setEditing(true);
          }}
        >
          Edit
        </Button>
      ) : (
        <span />
      )}
      {onRemove !== undefined ? (
        <button
          type="button"
          className="memory-row__remove"
          aria-label={removeLabel}
          onClick={onRemove}
        >
          <CloseIcon />
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}

// A small text editor for a row: Enter or leaving the field saves, Escape cancels.
function InlineText({
  initial,
  label,
  maxLength,
  save,
  done,
}: {
  initial: string;
  label: string;
  maxLength: number;
  save: (value: string) => Promise<boolean>;
  done: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState(false);
  const commit = async () => {
    if (draft.trim() === initial || (await save(draft.trim()))) done();
    else setError(true);
  };
  return (
    <input
      className="input input--card input--inline"
      aria-label={label}
      aria-invalid={error}
      autoFocus
      maxLength={maxLength}
      value={draft}
      onChange={(event) => {
        setDraft(event.target.value);
        setError(false);
      }}
      onBlur={() => void commit()}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") done();
      }}
    />
  );
}

export function Memory() {
  const { memory, settings, updateMemory, updateSettings, forgetEverything } = useStore();
  const addFolder = useAddFolder();
  const [confirming, setConfirming] = useState(false);
  const [forgetFailed, setForgetFailed] = useState(false);
  const { profile, folders, learned } = memory;

  return (
    <Screen
      orb="small"
      width="wide"
      title="What I know about you"
      help="Stored only on this computer. Edit or forget anything."
    >
      <SectionLabel>About you</SectionLabel>
      <GlassCard>
        <MemoryRow
          label="Name"
          value={profile.name === "" ? <span className="muted">Not set</span> : profile.name}
          removeLabel="Forget your name"
          onRemove={
            profile.name === "" ? undefined : () => void updateMemory({ profile: { name: "" } })
          }
          editor={(done) => (
            <InlineText
              label="Name"
              initial={profile.name}
              maxLength={60}
              done={done}
              save={async (name) => (await updateMemory({ profile: { name } })).ok}
            />
          )}
        />
        <MemoryRow
          label="Code editor"
          value={editorLabel(profile.editor)}
          removeLabel="Forget your code editor"
          onRemove={
            profile.editor === "none"
              ? undefined
              : () => void updateMemory({ profile: { editor: "none" } })
          }
          editor={(done) => (
            <Select
              label="Code editor"
              options={EDITOR_OPTIONS}
              value={profile.editor}
              onChange={(editor) => {
                void updateMemory({ profile: { editor } }).then(done);
              }}
            />
          )}
        />
        <MemoryRow
          label="Browser"
          value={profile.browser}
          removeLabel="Forget your browser"
          onRemove={
            profile.browser === DEFAULT_MEMORY.profile.browser
              ? undefined
              : () => void updateMemory({ profile: { browser: DEFAULT_MEMORY.profile.browser } })
          }
          editor={(done) => (
            <InlineText
              label="Browser"
              initial={profile.browser}
              maxLength={60}
              done={done}
              save={async (browser) => (await updateMemory({ profile: { browser } })).ok}
            />
          )}
        />
      </GlassCard>

      <SectionLabel>Your folders</SectionLabel>
      <GlassCard>
        {folders.map((folder) => (
          <MemoryRow
            key={folder.path}
            label={folder.name}
            value={folder.path}
            mono
            removeLabel={`Forget ${folder.name}`}
            onRemove={() => void updateMemory({ folders: folders.filter((f) => f !== folder) })}
            editor={(done) => (
              <InlineText
                label={`Name for ${folder.path}`}
                initial={folder.name}
                maxLength={40}
                done={done}
                save={async (name) =>
                  (
                    await updateMemory({
                      folders: folders.map((f) => (f === folder ? { ...f, name } : f)),
                    })
                  ).ok
                }
              />
            )}
          />
        ))}
        <div className="memory-row memory-row--add">
          <button type="button" className="chip chip--add" onClick={() => void addFolder()}>
            + Add folder
          </button>
        </div>
      </GlassCard>

      <SectionLabel>Things I've learned</SectionLabel>
      <GlassCard>
        {learned.length === 0 ? (
          <p className="memory-empty">
            Nothing yet. What I learn from what you do will show up here.
          </p>
        ) : (
          learned.map((item, index) => (
            <MemoryRow
              key={`${item.label}-${String(index)}`}
              label={item.request === undefined ? item.label : `"${item.label}"`}
              value={item.value}
              removeLabel={`Forget ${item.label}`}
              onRemove={() => void updateMemory({ learned: learned.filter((_, i) => i !== index) })}
            />
          ))
        )}
      </GlassCard>

      <div className="stack-gap stack-gap--large" />
      <ToggleCard title="Keep learning" description="Remember my frequent apps and folders">
        <Switch
          label="Keep learning"
          checked={settings.learn}
          onChange={(learn) => void updateSettings({ learn })}
        />
      </ToggleCard>

      <div className="forget">
        {confirming ? (
          <div className="confirm" role="alertdialog" aria-label="Forget everything?">
            <p className="confirm__text">
              Forget everything I know about you? Your name, folders and what I've learned are
              removed from this computer. This can't be undone.
            </p>
            {forgetFailed && (
              <p className="confirm__text confirm__text--error" role="alert">
                I couldn't forget everything. Something on this computer is keeping the file open.
                Try again in a moment.
              </p>
            )}
            <div className="confirm__actions">
              <Button
                variant="danger"
                autoFocus
                onClick={() => {
                  void forgetEverything().then((result) => {
                    setForgetFailed(!result.ok);
                    if (result.ok) setConfirming(false);
                  });
                }}
              >
                Forget everything
              </Button>
              <Button
                variant="link"
                onClick={() => {
                  setConfirming(false);
                }}
              >
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="danger"
            onClick={() => {
              setConfirming(true);
            }}
          >
            Forget everything
          </Button>
        )}
      </div>
    </Screen>
  );
}
