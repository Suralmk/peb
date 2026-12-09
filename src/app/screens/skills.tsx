import { useState } from "react";
import { Button } from "../components/button";
import { GlassCard } from "../components/cards";
import { Screen } from "../components/layout";
import { TextInput } from "../components/text-input";
import { peb } from "../peb";
import { SkillToggles } from "../skill-toggles";

export function Skills() {
  const [query, setQuery] = useState("");
  return (
    <Screen
      orb="small"
      width="normal"
      title="Skills"
      help="Things I can do. Turn off what you don't need."
    >
      <TextInput
        label="Search skills"
        hiddenLabel
        placeholder="Search skills"
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
      />
      <div className="stack-gap" />
      <SkillToggles query={query} />
      <GlassCard className="callout">
        <div>
          <div className="row-title">Want a skill that isn't here?</div>
          <div className="row-description">Peb is open source. Each skill is one small file.</div>
        </div>
        <Button variant="link" onClick={() => void peb.openLink("contributing")}>
          How to add a skill
        </Button>
      </GlassCard>
    </Screen>
  );
}
