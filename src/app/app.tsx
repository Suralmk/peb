import { useState } from "react";
import { ListenStatus, TopBar } from "./components/layout";
import { Onboarding } from "./onboarding/onboarding";
import { Home } from "./screens/home";
import { Memory } from "./screens/memory";
import { Settings } from "./screens/settings";
import { Skills } from "./screens/skills";
import { useStore } from "./store";

const TABS = [
  { id: "home", label: "Home", Screen: Home },
  { id: "skills", label: "Skills", Screen: Skills },
  { id: "memory", label: "Memory", Screen: Memory },
  { id: "settings", label: "Settings", Screen: Settings },
] as const;

type TabId = (typeof TABS)[number]["id"];

// Setup until it is finished, then the four tabs. No router: the saved setup step and one piece
// of state decide what shows.
export function App() {
  const { settings } = useStore();
  const [tab, setTab] = useState<TabId>("home");

  if (!settings.setup.completed) return <Onboarding />;

  const Current = TABS.find((t) => t.id === tab)?.Screen ?? Home;
  return (
    <>
      <TopBar
        center={
          <nav className="tabs" role="tablist" aria-label="Peb">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === tab}
                className="tab"
                onClick={() => {
                  setTab(t.id);
                  window.scrollTo({ top: 0 });
                }}
              >
                {t.label}
              </button>
            ))}
          </nav>
        }
        right={<ListenStatus shortcut={settings.shortcut} />}
      />
      <Current />
    </>
  );
}
