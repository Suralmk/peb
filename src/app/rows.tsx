import { useEffect, useState } from "react";
import { earsPatch, isKeyProvider, type KeyProvider, type Settings } from "../shared/settings";
import type { WhisperFiles } from "../shared/whisper-files";
import { Button } from "./components/button";
import { SettingsRow } from "./components/cards";
import { ChoicePills, type Choice } from "./components/choice-pills";
import { Select } from "./components/select";
import { TextInput } from "./components/text-input";
import {
  BRAIN_OPTIONS,
  DONE_SOUND_OPTIONS,
  EARS_OPTIONS,
  GLOW_OPTIONS,
  HASAB_LANGUAGE_OPTIONS,
  HASAB_SPEAKER_OPTIONS,
  IDLE_OPTIONS,
  POSITION_OPTIONS,
  PROVIDER_NAMES,
  SENSITIVITY_OPTIONS,
  SIZE_OPTIONS,
  VOICE_OPTIONS,
} from "./options";
import { peb } from "./peb";
import { useStore } from "./store";

// Settings rows shared by setup and the Settings tab, so both use the same options and words.

function PillsRow<T extends string>(props: {
  title: string;
  description: string;
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <SettingsRow title={props.title} description={props.description}>
      <ChoicePills
        label={props.title}
        options={props.options}
        value={props.value}
        onChange={props.onChange}
      />
    </SettingsRow>
  );
}

// A text setting saved when the field loses focus or on Enter. Invalid text goes back to the
// saved value; nothing is fixed up silently.
function SavedTextRow(props: {
  title: string;
  description: string;
  value: string;
  placeholder: string;
  save: (value: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(props.value);
  useEffect(() => {
    setDraft(props.value);
  }, [props.value]);
  const commit = async () => {
    if (draft === props.value) return;
    if (!(await props.save(draft.trim()))) setDraft(props.value);
  };
  return (
    <SettingsRow title={props.title} description={props.description}>
      <TextInput
        label={props.title}
        hiddenLabel
        inCard
        value={draft}
        placeholder={props.placeholder}
        maxLength={40}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </SettingsRow>
  );
}

export function BrainRow() {
  const { settings, updateSettings } = useStore();
  return (
    <SettingsRow title="Brain" description="Understands what you ask">
      <Select
        label="Brain"
        options={BRAIN_OPTIONS}
        value={settings.brain}
        onChange={(brain) => void updateSettings({ brain })}
      />
    </SettingsRow>
  );
}

export function EarsRow() {
  const { settings, updateSettings } = useStore();
  return (
    <>
      <SettingsRow title="Ears" description="Turns your voice into words">
        <Select
          label="Ears"
          options={EARS_OPTIONS}
          value={settings.ears}
          onChange={(ears) => void updateSettings(earsPatch(settings.ears, ears))}
        />
      </SettingsRow>
      {settings.ears === "whisper-local" && <SpeechFilesRow />}
    </>
  );
}

// Local Whisper's files are downloaded on first use (ADR 0007). Shown only while they're missing.
function SpeechFilesRow() {
  return (
    <FilesRow
      title="Speech files"
      size="About 160 MB, once, from GitHub and Hugging Face. Your voice stays here."
      read={peb.whisperFiles}
      start={peb.downloadWhisper}
    />
  );
}

function FilesRow(props: {
  title: string;
  size: string;
  read: () => Promise<WhisperFiles>;
  start: () => Promise<unknown>;
}) {
  const { read: readFiles, start } = props;
  const [files, setFiles] = useState<WhisperFiles | undefined>(undefined);
  const downloading = files?.kind === "downloading";

  useEffect(() => {
    let live = true;
    const read = () =>
      void readFiles().then((next) => {
        if (live) setFiles(next);
      });
    read();
    // Follow a running download; nothing to follow otherwise.
    const timer = downloading ? setInterval(read, 500) : undefined;
    return () => {
      live = false;
      if (timer !== undefined) clearInterval(timer);
    };
  }, [downloading, readFiles]);

  if (files === undefined || files.kind === "ready") return null;
  const description = files.kind === "failed" ? files.message : props.size;
  return (
    <SettingsRow title={props.title} description={description}>
      <div className="control-end">
        <Button
          variant="outline"
          disabled={downloading}
          onClick={() => {
            setFiles({ kind: "downloading", percent: 0 });
            void start();
          }}
        >
          {downloading
            ? `Downloading ${String(files.percent)}%`
            : files.kind === "failed"
              ? "Try again"
              : "Download"}
        </Button>
      </div>
    </SettingsRow>
  );
}

export function VoiceRow() {
  const { settings, updateSettings } = useStore();
  return (
    <>
      <SettingsRow title="Voice" description="Says results and answers out loud">
        <Select
          label="Voice"
          options={VOICE_OPTIONS}
          value={settings.voice}
          onChange={(voice) => void updateSettings({ voice })}
        />
      </SettingsRow>
      {settings.voice === "piper-local" && <VoiceFilesRow />}
    </>
  );
}

// Hasab's language (ears and voice) and speaker (voice), shown only while Hasab is chosen.
export function HasabRows() {
  const { settings, updateSettings } = useStore();
  if (settings.ears !== "hasab" && settings.voice !== "hasab") return null;
  return (
    <>
      <SettingsRow title="Hasab language" description="The language we speak together">
        <Select
          label="Hasab language"
          options={HASAB_LANGUAGE_OPTIONS}
          value={settings.hasab.language}
          onChange={(language) => void updateSettings({ hasab: { language } })}
        />
      </SettingsRow>
      {settings.voice === "hasab" && (
        <SettingsRow title="Hasab speaker" description="Who I sound like">
          <Select
            label="Hasab speaker"
            options={HASAB_SPEAKER_OPTIONS}
            value={settings.hasab.speaker}
            onChange={(speaker) => void updateSettings({ hasab: { speaker } })}
          />
        </SettingsRow>
      )}
    </>
  );
}

// Piper's files are downloaded on first use, like Whisper's. Shown only while they're missing.
function VoiceFilesRow() {
  return (
    <FilesRow
      title="Voice files"
      size="About 85 MB, once, from GitHub and Hugging Face. What I say stays here."
      read={peb.voiceFiles}
      start={peb.downloadVoice}
    />
  );
}

// The providers that need a key for the current choices: the brain's, the ears' and the voice's,
// each once.
export function keyProviders(settings: Settings): KeyProvider[] {
  const list: KeyProvider[] = [];
  for (const provider of [settings.brain, settings.ears, settings.voice]) {
    if (isKeyProvider(provider) && !list.includes(provider)) list.push(provider);
  }
  return list;
}

// The key goes straight to the main process, which encrypts it. The window never sees it again.
export function KeyRow({ provider, named }: { provider: KeyProvider; named: boolean }) {
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft("");
    setError(null);
    void peb.keysHas(provider).then(setSaved);
  }, [provider]);

  const commit = async () => {
    if (draft.trim() === "") return;
    const result = await peb.keysSet(provider, draft.trim());
    setDraft("");
    if (result.ok) {
      setSaved(true);
      setError(null);
    } else {
      setError(result.error);
    }
  };

  const title = named ? `${PROVIDER_NAMES[provider]} key` : "API key";
  return (
    <SettingsRow
      title={title}
      description={
        error ?? (saved ? "Saved, only on this computer" : "Stored only on this computer")
      }
    >
      <TextInput
        label={title}
        hiddenLabel
        inCard
        type="password"
        autoComplete="off"
        value={draft}
        placeholder={saved ? "••••••••••••••••" : "Paste your key"}
        aria-invalid={error !== null}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </SettingsRow>
  );
}

export function KeyRows() {
  const { settings } = useStore();
  const providers = keyProviders(settings);
  return (
    <>
      {providers.map((provider) => (
        <KeyRow
          key={provider}
          provider={provider}
          named={providers.length > 1 || provider !== settings.brain}
        />
      ))}
    </>
  );
}

export function WakeWordRow() {
  const { settings, updateSettings } = useStore();
  return (
    <SavedTextRow
      title="Wake word"
      description="Say this to get my attention"
      value={settings.wakeWord}
      placeholder="Hey Peb"
      save={async (wakeWord) => (await updateSettings({ wakeWord })).ok}
    />
  );
}

export function SensitivityRow() {
  const { settings, updateSettings } = useStore();
  return (
    <PillsRow
      title="Sensitivity"
      description="Fewer false wakes or easier to trigger"
      options={SENSITIVITY_OPTIONS}
      value={settings.sensitivity}
      onChange={(sensitivity) => void updateSettings({ sensitivity })}
    />
  );
}

export function DoneSoundRow() {
  const { settings, updateSettings } = useStore();
  return (
    <PillsRow
      title="Done sound"
      description="Plays when a task is finished"
      options={DONE_SOUND_OPTIONS}
      value={settings.doneSound}
      onChange={(doneSound) => void updateSettings({ doneSound })}
    />
  );
}

export function PositionRow() {
  const { settings, updateSettings } = useStore();
  return (
    <PillsRow
      title="Position"
      description="Where the orb sits"
      options={POSITION_OPTIONS}
      value={settings.orb.position}
      onChange={(position) => void updateSettings({ orb: { position } })}
    />
  );
}

export function SizeRow() {
  const { settings, updateSettings } = useStore();
  return (
    <PillsRow
      title="Size"
      description="How big the orb is"
      options={SIZE_OPTIONS}
      value={settings.orb.size}
      onChange={(size) => void updateSettings({ orb: { size } })}
    />
  );
}

export function GlowRow() {
  const { settings, updateSettings } = useStore();
  return (
    <PillsRow
      title="Glow"
      description="How bright I shine"
      options={GLOW_OPTIONS}
      value={settings.orb.glow}
      onChange={(glow) => void updateSettings({ orb: { glow } })}
    />
  );
}

export function IdleRow() {
  const { settings, updateSettings } = useStore();
  return (
    <PillsRow
      title="When idle"
      description="What I do while waiting"
      options={IDLE_OPTIONS}
      value={settings.orb.idle}
      onChange={(idle) => void updateSettings({ orb: { idle } })}
    />
  );
}

export function ShortcutRow() {
  const { settings, updateSettings } = useStore();
  return (
    <SavedTextRow
      title="Shortcut"
      description="Press it, then speak"
      value={settings.shortcut}
      placeholder="Ctrl + Alt + Space"
      save={async (shortcut) => (await updateSettings({ shortcut })).ok}
    />
  );
}
