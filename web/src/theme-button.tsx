import { useState } from "react";

type Theme = "light" | "dark";

// Switches between Night and Paper. public/theme.js has already set the first one.
export function ThemeButton() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );
  const next: Theme = theme === "light" ? "dark" : "light";
  const label = `Switch to ${next} mode`;
  return (
    <button
      type="button"
      className="theme"
      aria-label={label}
      title={label}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("theme", next);
        } catch {
          // Storage can be blocked; the choice then lasts until the page closes.
        }
        setTheme(next);
      }}
    >
      <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">
        {theme === "light" ? (
          <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" />
        ) : (
          <path d="M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10 1.8v1.6M10 16.6v1.6M1.8 10h1.6M16.6 10h1.6M4.2 4.2l1.1 1.1M14.7 14.7l1.1 1.1M4.2 15.8l1.1-1.1M14.7 5.3l1.1-1.1" />
        )}
      </svg>
    </button>
  );
}
