import { afterEach, expect, test, vi } from "vitest";
import {
  applyTheme,
  initializeTheme,
  savedTheme,
  selectTheme,
  THEME_KEY,
} from "./theme";

afterEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

test("missing and unsupported preferences default to light regardless of device setting", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  expect(initializeTheme()).toBe("light");
  for (const value of ["unexpected", "DARK", "", "null"]) {
    window.localStorage.setItem(THEME_KEY, value);
    expect(savedTheme()).toBe("light");
  }
  expect(document.documentElement.dataset.theme).toBe("light");
  vi.unstubAllGlobals();
});

test("valid choices initialize, apply and save", () => {
  for (const theme of ["dark", "light"] as const) {
    selectTheme(theme);
    expect(window.localStorage.getItem(THEME_KEY)).toBe(theme);
    expect(document.documentElement.dataset.theme).toBe(theme);
    applyTheme("dark");
    expect(initializeTheme()).toBe(theme);
    expect(document.documentElement.dataset.theme).toBe(theme);
  }
});

test("storage failures do not block startup or switching", () => {
  vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
    throw new Error("denied");
  });
  vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
    throw new Error("denied");
  });
  expect(initializeTheme()).toBe("light");
  expect(() => selectTheme("dark")).not.toThrow();
  expect(document.documentElement.dataset.theme).toBe("dark");
});
