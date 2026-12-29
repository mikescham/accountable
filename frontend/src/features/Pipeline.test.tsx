import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { Pipeline } from "./Pipeline";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("PIPE-04 failed menu move restores the prior board and shows an error", async () => {
  const card = {
    id: "deal",
    name: "Test deal",
    organization_name: "Org",
    organization_archived_at: "2026-06-01T00:00:00Z",
    stage: "new",
    value_cents: 100,
    probability: 10,
    expected_close_date: "2030-01-01",
    late: false,
  };
  const stages = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
  const columns = stages.map((stage) => ({
    stage,
    deals: stage === "new" ? [card] : [],
    count: stage === "new" ? 1 : 0,
    value_cents: stage === "new" ? 100 : 0,
    expected_cents: ["won", "lost"].includes(stage)
      ? null
      : stage === "new"
        ? 10
        : 0,
  }));
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockImplementation(async (_url, init) =>
        init?.method === "POST"
          ? { ok: false, json: async () => ({ message: "Move rejected" }) }
          : {
              ok: true,
              json: async () => ({
                columns,
                open_count: 1,
                open_value_cents: 100,
                open_expected_cents: 10,
              }),
            },
      ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Pipeline />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  const link = await screen.findByRole("link", { name: "Test deal" });
  const article = link.closest("article")!;
  expect(within(article).getByText("Archived")).toBeInTheDocument();
  fireEvent.click(within(article).getByText("Move deal"));
  fireEvent.change(within(article).getByLabelText("Stage"), {
    target: { value: "won" },
  });
  fireEvent.click(within(article).getByRole("button", { name: /^Move$/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Move rejected");
  expect(
    screen.getByRole("link", { name: "Test deal" }).closest("section"),
  ).toHaveTextContent("New");
});

test("PIPE-04 pending move disables further moves until the server responds", async () => {
  const card = {
    id: "pending",
    name: "Pending deal",
    organization_name: "Org",
    stage: "new",
    value_cents: 100,
    probability: 10,
    expected_close_date: "2030-01-01",
    late: false,
  };
  const columns = [
    "new",
    "qualified",
    "proposal",
    "negotiation",
    "won",
    "lost",
  ].map((stage) => ({
    stage,
    deals: stage === "new" ? [card] : [],
    count: stage === "new" ? 1 : 0,
    value_cents: stage === "new" ? 100 : 0,
    expected_cents: ["won", "lost"].includes(stage) ? null : 0,
  }));
  let complete!: (response: unknown) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (_url, init) =>
      init?.method === "POST"
        ? new Promise((resolve) => {
            complete = resolve;
          })
        : {
            ok: true,
            json: async () => ({
              columns,
              open_count: 1,
              open_value_cents: 100,
              open_expected_cents: 10,
            }),
          },
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Pipeline />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  const article = (
    await screen.findByRole("link", { name: "Pending deal" })
  ).closest("article")!;
  fireEvent.click(within(article).getByText("Move deal"));
  fireEvent.click(within(article).getByRole("button", { name: /^Move$/ }));
  expect(
    await screen.findByRole("button", { name: "Drag Pending deal" }),
  ).toBeDisabled();
  complete({ ok: false, json: async () => ({ message: "Try again" }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
});
