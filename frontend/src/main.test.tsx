import { afterEach, expect, test, vi } from "vitest";
import { THEME_KEY } from "./theme";

const render = vi.fn();
const createRoot = vi.fn(() => ({ render }));
vi.mock("react-dom/client", () => ({ createRoot }));
vi.mock("./App", () => ({ default: () => null }));

afterEach(() => {
  document.body.innerHTML = "";
  render.mockClear();
  createRoot.mockClear();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("main applies a saved theme before mounting", async () => {
  vi.resetModules();
  window.localStorage.setItem(THEME_KEY, "dark");
  document.body.innerHTML = '<div id="root"></div>';
  createRoot.mockImplementationOnce(() => ({
    render: vi.fn(() => {
      expect(document.documentElement.dataset.theme).toBe("dark");
    }),
  }));
  await import("./main");
});

test("main mounts in light mode when storage cannot be read", async () => {
  vi.resetModules();
  vi.spyOn(window.localStorage, "getItem").mockImplementationOnce(() => {
    throw new Error("denied");
  });
  document.body.innerHTML = '<div id="root"></div>';
  await import("./main");
  expect(document.documentElement.dataset.theme).toBe("light");
  vi.restoreAllMocks();
});

test("main mounts the application in the root node", async () => {
  vi.resetModules();
  document.body.innerHTML = '<div id="root"></div>';
  await import("./main");
  expect(createRoot).toHaveBeenCalledWith(document.getElementById("root"));
  expect(render).toHaveBeenCalledOnce();
});
