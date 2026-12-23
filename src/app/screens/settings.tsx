import { useEffect, useState } from "react";
import { Button } from "../components/button";
import { GlassCard, SectionLabel, SettingsRow } from "../components/cards";
import { Screen } from "../components/layout";
import { Switch } from "../components/switch";
import { disclosure } from "../onboarding/disclosure";
import { peb } from "../peb";
import {
  BrainRow,
  DoneSoundRow,
  EarsRow,
  GlowRow,
  HasabRows,
  IdleRow,
  KeyRows,
  PositionRow,
  SensitivityRow,
  ShortcutRow,
  SizeRow,
  VoiceRow,
  WakeWordRow,
} from "../rows";
import { useStore } from "../store";

// Every choice from setup, with the same options and words, plus what only Settings has.
export function Settings() {
  const { settings, updateSettings } = useStore();
  const [version, setVersion] = useState("");
  useEffect(() => {
    void peb.version().then(setVersion);
  }, []);

  return (
    <Screen
      orb="small"
      width="wide"
      title="Settings"
      help="Change how I think, listen, look and start."
    >
      <SectionLabel>Models</SectionLabel>
      <GlassCard>
        <BrainRow />
        <KeyRows />
        <EarsRow />
        <VoiceRow />
        <HasabRows />
      </GlassCard>
      <p className="screen__note">{disclosure(settings.brain, settings.ears, settings.voice)}</p>

      <SectionLabel>Listening</SectionLabel>
      <GlassCard>
        <WakeWordRow />
        <SensitivityRow />
        <DoneSoundRow />
        <SettingsRow
          title="Keep listening"
          description={
            settings.ears === "hasab"
              ? "After I answer, I listen for more. Hasab charges at least a minute each time"
              : "After I answer, I listen for more"
          }
        >
          <div className="control-end">
            <Switch
              label="Keep listening"
              checked={settings.followUp}
              onChange={(followUp) => void updateSettings({ followUp })}
            />
          </div>
        </SettingsRow>
      </GlassCard>

      <SectionLabel>Orb</SectionLabel>
      <GlassCard>
        <PositionRow />
        <SizeRow />
        <GlowRow />
        <IdleRow />
      </GlassCard>

      <SectionLabel>General</SectionLabel>
      <GlassCard>
        <SettingsRow title="Start with Windows" description="I open when your PC starts">
          <div className="control-end">
            <Switch
              label="Start with Windows"
              checked={settings.startWithWindows}
              onChange={(startWithWindows) => void updateSettings({ startWithWindows })}
            />
          </div>
        </SettingsRow>
        <SettingsRow title="Notifications" description="For timers and reminders">
          <div className="control-end">
            <Switch
              label="Notifications"
              checked={settings.notifications}
              onChange={(notifications) => void updateSettings({ notifications })}
            />
          </div>
        </SettingsRow>
        <ShortcutRow />
      </GlassCard>

      <SectionLabel>About</SectionLabel>
      <GlassCard>
        <SettingsRow title="Peb" description="Open source desktop voice assistant">
          <div className="control-end row-description">Version {version}</div>
        </SettingsRow>
        <SettingsRow title="Updates" description="See if there's a newer version">
          <div className="control-end">
            <Button variant="outline" onClick={() => void peb.openLink("releases")}>
              Check for updates
            </Button>
          </div>
        </SettingsRow>
      </GlassCard>

      <div className="screen__after screen__after--spaced">
        <Button
          variant="link"
          onClick={() => void updateSettings({ setup: { completed: false, step: 0 } })}
        >
          Run setup again
        </Button>
      </div>
    </Screen>
  );
}
