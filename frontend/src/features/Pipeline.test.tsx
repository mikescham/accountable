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
import { Column, Pipeline } from "./Pipeline";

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
    vi.fn().mockImplementation(async (_url, init) =>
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

test("PIPE-04 optimistic stage moves update probability and all open totals", async () => {
  const { optimistic } = await import("./Pipeline");
  const board = {
    columns: [
      {
        stage: "new",
        deals: [
          {
            id: "deal",
            name: "Deal",
            stage: "new",
            value_cents: 101,
            probability: 10,
            expected_close_date: "2026-07-01",
            organization_name: "Org",
            late: false,
          },
        ],
        count: 1,
        value_cents: 101,
        expected_cents: 10,
      },
      {
        stage: "qualified",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: 0,
      },
      {
        stage: "proposal",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: 0,
      },
      {
        stage: "negotiation",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: 0,
      },
      {
        stage: "won",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: null,
      },
      {
        stage: "lost",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: null,
      },
    ],
    open_count: 1,
    open_value_cents: 101,
    open_expected_cents: 10,
  };
  const moved = optimistic(board, "deal", "proposal", 0);
  expect(moved.columns[0].deals).toEqual([]);
  expect(moved.columns[2].deals[0]).toMatchObject({
    stage: "proposal",
    probability: 50,
  });
  expect(moved.open_count).toBe(1);
  expect(moved.open_value_cents).toBe(101);
  expect(moved.open_expected_cents).toBe(51);
  expect(board.columns[0].deals).toHaveLength(1);
});

test("PIPE-04 optimistic same-stage reorder preserves deal state", async () => {
  const { optimistic } = await import("./Pipeline");
  const first = {
    id: "first",
    name: "First",
    stage: "new",
    value_cents: 100,
    probability: 17,
    expected_close_date: "2026-08-01",
    organization_name: "Org",
    late: false,
  };
  const second = { ...first, id: "second", name: "Second", probability: 21 };
  const board = {
    columns: [
      {
        stage: "new",
        deals: [first, second],
        count: 2,
        value_cents: 200,
        expected_cents: 38,
      },
      {
        stage: "qualified",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: 0,
      },
      {
        stage: "proposal",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: 0,
      },
      {
        stage: "negotiation",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: 0,
      },
      {
        stage: "won",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: null,
      },
      {
        stage: "lost",
        deals: [],
        count: 0,
        value_cents: 0,
        expected_cents: null,
      },
    ],
    open_count: 2,
    open_value_cents: 200,
    open_expected_cents: 38,
  };
  const moved = optimistic(board, "first", "new", 1);
  expect(moved.columns[0].deals.map((deal) => deal.id)).toEqual([
    "second",
    "first",
  ]);
  expect(moved.columns[0].deals[1].probability).toBe(17);
});

test("PIPE-04 drag target helpers find cards, columns, and insertion positions", async () => {
  const { findDeal, findDropColumn, insertionPosition, reorderPosition } =
    await import("./Pipeline");
  const deal = {
    id: "deal",
    name: "Deal",
    stage: "qualified",
    value_cents: 100,
    probability: 25,
    expected_close_date: "2026-08-01",
    organization_name: "Org",
    late: false,
  };
  const column = {
    stage: "qualified",
    deals: [deal],
    count: 1,
    value_cents: 100,
    expected_cents: 25,
  };
  const columns = [column];
  expect(findDeal(columns, "deal")).toBe(deal);
  expect(findDeal(columns, "missing")).toBeUndefined();
  expect(findDropColumn(columns, "column-qualified")).toBe(column);
  expect(findDropColumn(columns, "deal")).toBe(column);
  expect(findDropColumn(columns, "missing")).toBeUndefined();
  expect(insertionPosition(column, "deal")).toBe(0);
  expect(insertionPosition(column, "column-qualified")).toBe(1);
  expect(reorderPosition(column, "deal", "missing")).toBe(0);
});

test("PIPE-01 empty column explains its state and adds a deal at that stage", () => {
  const add = vi.fn();
  render(
    <BrowserRouter>
      <Column
        column={{
          stage: "proposal",
          deals: [],
          count: 0,
          value_cents: 0,
          expected_cents: 0,
        }}
        columns={[]}
        move={() => {}}
        add={add}
        pending={false}
        previewPosition={null}
        previewHeight={100}
      />
    </BrowserRouter>,
  );
  expect(screen.getByText("No deals in this stage.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "+ Add deal" }));
  expect(add).toHaveBeenCalledWith("proposal");
});

test("PIPE-03 card menu moves a deal to a selected stage and position", () => {
  const move = vi.fn();
  const deal = {
    id: "deal",
    name: "Card deal",
    stage: "new",
    value_cents: 12345,
    probability: 10,
    expected_close_date: "2026-07-01",
    organization_name: "Org",
    late: true,
  };
  const columns = [
    {
      stage: "new",
      deals: [deal],
      count: 1,
      value_cents: 12345,
      expected_cents: 1235,
    },
    {
      stage: "qualified",
      deals: [],
      count: 0,
      value_cents: 0,
      expected_cents: 0,
    },
  ];
  render(
    <BrowserRouter>
      <Column
        column={columns[0]}
        columns={columns}
        move={move}
        add={() => {}}
        pending={false}
        previewPosition={null}
        previewHeight={100}
      />
    </BrowserRouter>,
  );
  expect(screen.getByText("Late")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Move deal"));
  fireEvent.change(screen.getByLabelText("Stage"), {
    target: { value: "qualified" },
  });
  fireEvent.change(screen.getByLabelText("Position"), {
    target: { value: "2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Move" }));
  expect(move).toHaveBeenCalledWith("deal", "qualified", 1);
});
