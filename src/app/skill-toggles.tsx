import { SKILL_GROUPS } from "../shared/skills-catalog";
import { ToggleCard } from "./components/cards";
import { Switch } from "./components/switch";
import { useStore } from "./store";

// The skill groups as a toggle list: one column (ADR 0006), used in setup and the Skills tab.
export function SkillToggles({ query = "" }: { query?: string }) {
  const { settings, updateSettings } = useStore();
  const q = query.trim().toLowerCase();
  const groups = SKILL_GROUPS.filter(
    (g) => q === "" || g.title.toLowerCase().includes(q) || g.example.toLowerCase().includes(q),
  );
  if (groups.length === 0) {
    return <p className="empty-note">No skill matches that. Try another word.</p>;
  }
  return (
    <div className="toggle-list">
      {groups.map((g) => (
        <ToggleCard key={g.id} title={g.title} description={g.example}>
          <Switch
            label={g.title}
            checked={settings.skills[g.id]}
            onChange={(on) => void updateSettings({ skills: { [g.id]: on } })}
          />
        </ToggleCard>
      ))}
    </div>
  );
}
