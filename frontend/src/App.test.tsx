import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { fireEvent, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import App, { formatMoney, formatMonth, formatRevenue, State } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("NAV-01 dashboard shows charts, tasks, history, and completes a follow-up", async () => {
  const request = vi.fn().mockImplementation(async (_url, init) => ({
    ok: true,
    json: async () =>
      init?.method === "PATCH"
        ? { id: "task", done: true }
        : {
            open_value_cents: 0,
            expected_cents: 0,
            open_count: 0,
            overdue_count: 0,
            funnel: [
              { stage: "new", value_cents: 100 },
              { stage: "qualified", value_cents: 50 },
            ],
            won_months: [
              { month: "2026-05", count: 1, value_cents: 25000 },
              { month: "2026-06", count: 0, value_cents: 0 },
            ],
            overdue: [
              {
                id: "task",
                description: "Call back",
                subject_type: "contact",
                subject_id: "contact",
                subject_name: "Archived contact",
                subject_archived: true,
                follow_up_date: "2026-06-11",
              },
            ],
            upcoming: [
              {
                id: "future",
                description: "Send proposal",
                subject_type: "deal",
                subject_id: "deal",
                subject_name: "New deal",
                follow_up_date: "2026-06-13",
              },
            ],
            recent_activity: [
              {
                id: "event",
                entry_type: "stage_event",
                subject_type: "deal",
                subject_id: "deal",
                subject_name: "New deal",
                previous_stage: "proposal",
                new_stage: "negotiation",
                occurred_at: "2026-06-12T11:00:00Z",
              },
            ],
          },
  }));
  vi.stubGlobal("fetch", request);
  render(<App />);
  expect(
    screen.getByRole("navigation", { name: "Main navigation" }),
  ).toBeTruthy();
  expect(
    await screen.findByRole("heading", { name: "Dashboard" }),
  ).toBeTruthy();
  expect(screen.getAllByText("Archived").length).toBeGreaterThan(0);
  expect(screen.getByText("Call back")).toBeInTheDocument();
  expect(screen.getByText("Send proposal")).toBeInTheDocument();
  expect(
    screen.getByText("Moved from Proposal to Negotiation"),
  ).toBeInTheDocument();
  expect(screen.getByText("2026-05: $250.00")).toBeInTheDocument();
  const toggle = screen.getByRole("button", { name: "Dark mode" });
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("Call back")).toBeInTheDocument();
  expect(screen.getByText("2026-05: $250.00")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Mark Call back done" }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      "/api/activities/task",
      expect.objectContaining({ method: "PATCH" }),
    ),
  );
});

test("NAV-01 shared loading and error states give clear feedback", () => {
  const { rerender } = render(
    <State pending={true} error={null}>
      <p>Loaded</p>
    </State>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  rerender(
    <State pending={false} error={new Error("Server unavailable")}>
      <p>Loaded</p>
    </State>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Server unavailable");
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalledOnce();
  rerender(
    <State pending={false} error={null}>
      <p>Loaded</p>
    </State>,
  );
  expect(screen.getByText("Loaded")).toBeInTheDocument();
});

test("NAV-01 chart formatters keep month and revenue labels readable", () => {
  expect(formatMonth("2026-06")).toBe("Jun");
  expect(formatRevenue(250000)).toBe("$3k");
  expect(formatMoney(25000)).toBe("$250.00");
});
