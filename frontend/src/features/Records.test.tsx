import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { ActivityForm, RecordForm } from "./Records";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("editing activity description preserves the exact occurrence timestamp", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ActivityForm kind="contacts" subjectId="person" record={{ id: "activity", type: "note", description: "Original", occurred_at: "2026-06-12T11:22:33.123Z", done: false }} close={() => {}} />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Changed" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.description).toBe("Changed");
  expect(body).not.toHaveProperty("occurred_at");
});

test("NAV-06 failed save keeps entered fields and displays the server error", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: false,
        json: async () => ({
          message: "Name already used",
          fields: { name: "Choose another name" },
        }),
      }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RecordForm kind="organizations" close={() => {}} />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Kept name" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Name already used",
  );
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe(
    "Kept name",
  );
});

test("NAV-04 cancelling archive makes no mutation and explains the effect", async () => {
  const request = vi
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          {
            id: "one",
            name: "Example",
            industry: "Tech",
            contact_count: 1,
            deal_count: 2,
            archived_at: null,
          },
        ],
        total: 1,
        page: 1,
        page_size: 25,
      }),
    });
  vi.stubGlobal("fetch", request);
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const { Records } = await import("./Records");
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Records kind="organizations" />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Archive" }));
  expect(confirm).toHaveBeenCalledWith(
    expect.stringContaining("Existing contacts and deals remain active"),
  );
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("Example"));
  expect(request).toHaveBeenCalledTimes(1);
  confirm.mockRestore();
});

test.each([
  ["organizations", "Existing contacts and deals remain active"],
  ["contacts", "unfinished follow-ups remain active"],
  ["deals", "won history remains"],
  ["activities", "leaves recent activity and follow-up tasks"],
])(
  "NAV-04 %s archive explains its effects and cancellation makes no request",
  async (kind, message) => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { ArchiveButton } = await import("./Records");
    render(
      <ArchiveButton
        kind={kind}
        row={{
          id: "id",
          name: "Named record",
          description: "Named record",
          archived_at: null,
        }}
        refresh={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining("Named record"),
    );
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining(message));
    expect(request).not.toHaveBeenCalled();
    confirm.mockRestore();
  },
);
