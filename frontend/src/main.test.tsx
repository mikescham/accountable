import { afterEach, expect, test, vi } from "vitest";

const render = vi.fn();
const createRoot = vi.fn(() => ({ render }));
vi.mock("react-dom/client", () => ({ createRoot }));
vi.mock("./App", () => ({ default: () => null }));

afterEach(() => {
  document.body.innerHTML = "";
  render.mockClear();
  createRoot.mockClear();
});

test("main mounts the application in the root node", async () => {
  document.body.innerHTML = '<div id="root"></div>';
  await import("./main");
  expect(createRoot).toHaveBeenCalledWith(document.getElementById("root"));
  expect(render).toHaveBeenCalledOnce();
});
