import { useState, type ReactNode } from "react";
import { MAX_FOLDERS, type NamedFolder } from "../../shared/memory";
import type { SetupStep } from "../../shared/settings";
import { Button } from "../components/button";
import { Chip, GlassCard, ToggleCard } from "../components/cards";
import { ChoicePills } from "../components/choice-pills";
import { Screen, StepDots, TopBar } from "../components/layout";
import { Switch } from "../components/switch";
import { TextInput } from "../components/text-input";
import { EDITOR_OPTIONS } from "../options";
import { peb } from "../peb";
import {
  BrainRow,
  DoneSoundRow,
  EarsRow,
  HasabRows,
  GlowRow,
  IdleRow,
  KeyRows,
  PositionRow,
  ShortcutRow,
  SizeRow,
  WakeWordRow,
} from "../rows";
import { SkillToggles } from "../skill-toggles";
import { useStore } from "../store";
import { disclosure } from "./disclosure";
import { nextStep, prevStep } from "./steps";

const SETUP_STEPS = 5;

// Welcome, the five setup steps and Done. The current step is saved, so closing the window
// part way reopens on the same step.
export function Onboarding() {
  const { settings, updateSettings } = useStore();
  const step = settings.setup.step;
  const go = (to: SetupStep) => void updateSettings({ setup: { step: to } });
  const next = () => {
    go(nextStep(step));
  };
  const back = () => {
    go(prevStep(step));
  };

  const right =
    step === 0 ? (
      <button type="button" className="top-link" onClick={() => void peb.openLink("repo")}>
        Open source
      </button>
    ) : step <= SETUP_STEPS ? (
      <StepDots current={step} total={SETUP_STEPS} />
    ) : null;

  return (
    <>
      <TopBar right={right} />
      {step === 0 && <Welcome onNext={next} />}
      {step === 1 && <AboutYou onNext={next} />}
      {step === 2 && <BrainAndEars onNext={next} onBack={back} />}
      {step === 3 && <SkillsStep onNext={next} onBack={back} />}
      {step === 4 && <LookAndFeel onNext={next} onBack={back} />}
      {step === 5 && <Permissions onNext={next} onBack={back} />}
      {step === 6 && <Done />}
    </>
  );
}

function Actions({
  primary,
  onPrimary,
  link,
  onLink,
}: {
  primary: string;
  onPrimary: () => void;
  link: string;
  onLink: () => void;
}) {
  return (
    <>
      <Button variant="primary" onClick={onPrimary}>
        {primary}
      </Button>
      <div className="screen__after">
        <Button variant="link" onClick={onLink}>
          {link}
        </Button>
      </div>
    </>
  );
}

function Welcome({ onNext }: { onNext: () => void }) {
  return (
    <Screen
      orb="large"
      titleSize="h1"
      width="normal"
      hero
      title="Hey, I'm Peb."
      help="Your voice assistant for this computer. Tell me what you need and I'll open it, find it or do it."
    >
      <Button variant="primary" narrow onClick={onNext}>
        Get started
      </Button>
      <p className="screen__note">Setup takes about a minute.</p>
    </Screen>
  );
}

// Folder names must be unique; a second "portfolio" becomes "portfolio 2".
function uniqueName(name: string, folders: readonly NamedFolder[]): string {
  const taken = new Set(folders.map((f) => f.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  let n = 2;
  while (taken.has(`${name} ${String(n)}`.toLowerCase())) n += 1;
  return `${name} ${String(n)}`;
}

export function useAddFolder(): () => Promise<void> {
  const { memory, updateMemory } = useStore();
  return async () => {
    const picked = await peb.pickFolder();
    if (picked === null) return;
    if (memory.folders.some((f) => f.path.toLowerCase() === picked.path.toLowerCase())) return;
    const folder = { name: uniqueName(picked.name, memory.folders), path: picked.path };
    await updateMemory({ folders: [...memory.folders, folder] });
  };
}

function AboutYou({ onNext }: { onNext: () => void }) {
  const { memory, updateMemory } = useStore();
  const [name, setName] = useState(memory.profile.name);
  const addFolder = useAddFolder();
  const saveName = async () => {
    if (name.trim() !== memory.profile.name) await updateMemory({ profile: { name: name.trim() } });
  };

  return (
    <Screen
      orb="medium"
      width="narrow"
      title="Hi, I'm Peb."
      help="Three quick things and I'm ready to help."
    >
      <div className="form-stack">
        <TextInput
          label="What should I call you?"
          placeholder="Your name"
          value={name}
          maxLength={60}
          autoComplete="given-name"
          onChange={(event) => {
            setName(event.target.value);
          }}
          onBlur={() => void saveName()}
        />
        <Group label="Which code editor do you use?">
          <ChoicePills
            label="Which code editor do you use?"
            options={EDITOR_OPTIONS}
            value={memory.profile.editor}
            onChange={(editor) => void updateMemory({ profile: { editor } })}
          />
        </Group>
        <Group label="Folders you open a lot">
          <div className="chips">
            {memory.folders.map((folder) => (
              <Chip
                key={folder.path}
                label={folder.name}
                onRemove={() =>
                  void updateMemory({ folders: memory.folders.filter((f) => f !== folder) })
                }
              />
            ))}
            {memory.folders.length < MAX_FOLDERS && (
              <button type="button" className="chip chip--add" onClick={() => void addFolder()}>
                + Add folder
              </button>
            )}
          </div>
        </Group>
      </div>
      <Actions
        primary="Continue"
        onPrimary={() => {
          void saveName().then(onNext);
        }}
        link="Skip for now"
        onLink={onNext}
      />
    </Screen>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field__label">{label}</span>
      {children}
    </div>
  );
}

function BrainAndEars({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const { settings } = useStore();
  return (
    <Screen
      orb="small"
      width="normal"
      title="How should I think and listen?"
      help="Use your own API key, or a model on this computer. You can change it later."
    >
      <GlassCard>
        <BrainRow />
        <KeyRows />
        <EarsRow />
        <HasabRows />
        <WakeWordRow />
        <DoneSoundRow />
      </GlassCard>
      <p className="screen__note">{disclosure(settings.brain, settings.ears)}</p>
      <Actions primary="Continue" onPrimary={onNext} link="Back" onLink={onBack} />
    </Screen>
  );
}

function SkillsStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  return (
    <Screen
      orb="small"
      width="normal"
      title="What can I do for you?"
      help="Everything is on. Turn off anything you don't want."
    >
      <SkillToggles />
      <Actions primary="Continue" onPrimary={onNext} link="Back" onLink={onBack} />
    </Screen>
  );
}

function LookAndFeel({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  return (
    <Screen
      orb="small"
      width="wide"
      title="Make me feel at home"
      help="Choose where I sit and how I look on your screen."
    >
      <GlassCard>
        <PositionRow />
        <SizeRow />
        <GlowRow />
        <IdleRow />
        <ShortcutRow />
      </GlassCard>
      <Actions primary="Continue" onPrimary={onNext} link="Back" onLink={onBack} />
    </Screen>
  );
}

export function PermissionToggles() {
  const { settings, updateSettings } = useStore();
  return (
    <div className="toggle-list">
      <ToggleCard title="Microphone" description={'So I can hear "Hey Peb"'}>
        <Button variant="selected" onClick={() => void peb.openMicrophoneSettings()}>
          Allow
        </Button>
      </ToggleCard>
      <ToggleCard title="Start with Windows" description="I open when your PC starts">
        <Switch
          label="Start with Windows"
          checked={settings.startWithWindows}
          onChange={(startWithWindows) => void updateSettings({ startWithWindows })}
        />
      </ToggleCard>
      <ToggleCard title="Notifications" description="For timers and reminders">
        <Switch
          label="Notifications"
          checked={settings.notifications}
          onChange={(notifications) => void updateSettings({ notifications })}
        />
      </ToggleCard>
      <ToggleCard
        title="Learn from what I do"
        description="Remember my frequent apps and folders, on this computer only"
      >
        <Switch
          label="Learn from what I do"
          checked={settings.learn}
          onChange={(learn) => void updateSettings({ learn })}
        />
      </ToggleCard>
    </div>
  );
}

function Permissions({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  return (
    <Screen
      orb="small"
      width="narrow"
      title="Last thing: a few permissions"
      help="I only ask for what I need, and you can change these later."
    >
      <PermissionToggles />
      <Actions primary="Finish setup" onPrimary={onNext} link="Back" onLink={onBack} />
    </Screen>
  );
}

const TRY_SAYING = ["Hey Peb, open Downloads", "Hey Peb, find my CV", "Hey Peb, open Peb"];

function Done() {
  const { updateSettings } = useStore();
  const finish = async () => {
    const result = await updateSettings({ setup: { completed: true, step: 6 } });
    if (result.ok) await peb.closeWindow();
  };
  return (
    <Screen
      orb="large"
      titleSize="h1"
      width="normal"
      hero
      title="You're all set."
      help={
        'This window will close and I\'ll wait at the bottom of your screen. Say "Hey Peb" whenever you need me.'
      }
    >
      <p className="screen__kicker">Try saying</p>
      <div className="suggestions">
        {TRY_SAYING.map((s) => (
          <span key={s} className="suggestion">
            {s}
          </span>
        ))}
      </div>
      <Button variant="primary" narrow onClick={() => void finish()}>
        Start using Peb
      </Button>
    </Screen>
  );
}
