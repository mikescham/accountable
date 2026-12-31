import { useState } from "react";
import { selectTheme, Theme } from "./theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  const dark = theme === "dark";
  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label="Dark mode"
      aria-pressed={dark}
      onClick={() => {
        const next = dark ? "light" : "dark";
        selectTheme(next);
        setTheme(next);
      }}
    >
      <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
      <span>Dark mode</span>
    </button>
  );
}
