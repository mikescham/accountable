export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

export function savedTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function initializeTheme(): Theme {
  const theme = savedTheme();
  applyTheme(theme);
  return theme;
}

export function selectTheme(theme: Theme): void {
  applyTheme(theme);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The selected mode still works for the current page when storage is denied.
  }
}
