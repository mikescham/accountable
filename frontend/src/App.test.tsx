import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import App from "./App";

afterEach(() => vi.unstubAllGlobals());

test("NAV-01 renders navigation and dashboard state", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          open_value_cents: 0,
          expected_cents: 0,
          open_count: 0,
          overdue_count: 0,
          funnel: [],
          won_months: [],
          overdue: [],
          upcoming: [],
          recent_activity: [],
        }),
      }),
  );
  render(<App />);
  expect(
    screen.getByRole("navigation", { name: "Main navigation" }),
  ).toBeTruthy();
  expect(
    await screen.findByRole("heading", { name: "Dashboard" }),
  ).toBeTruthy();
});
