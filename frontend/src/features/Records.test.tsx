import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { BrowserRouter, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import {
  ActivityForm,
  ArchiveButton,
  Detail,
  RecordForm,
  Records,
} from "./Records";
import { selectTheme } from "../theme";

function renderRecordForm(kind: "organizations" | "contacts" | "deals") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RecordForm kind={kind} close={() => {}} />
      </BrowserRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("editing activity description preserves the exact occurrence timestamp", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ActivityForm
        kind="contacts"
        subjectId="person"
        record={{
          id: "activity",
          type: "note",
          description: "Original",
          occurred_at: "2026-06-12T11:22:33.123Z",
          done: false,
        }}
        close={() => {}}
      />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "Changed" },
  });
  fireEvent.submit(
    screen.getByRole("button", { name: "Save" }).closest("form")!,
  );
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.description).toBe("Changed");
  expect(body).not.toHaveProperty("occurred_at");
});

test("NAV-06 failed save keeps entered fields and displays the server error", async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: false,
    json: async () => ({
      message: "Name already used",
      fields: { name: "Choose another name" },
    }),
  });
  vi.stubGlobal("fetch", fetchMock);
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
  fireEvent.submit(
    screen.getByRole("button", { name: "Save" }).closest("form")!,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Name already used",
  );
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe(
    "Kept name",
  );
  selectTheme("dark");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Name already used");
  expect(screen.getByLabelText("Name")).toHaveValue("Kept name");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("NAV-04 cancelling archive makes no mutation and explains the effect", async () => {
  const request = vi.fn().mockResolvedValue({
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

test("NAV-03 creates a contact with its organization and status", async () => {
  const request = vi.fn().mockImplementation(async (url, init) => ({
    ok: true,
    json: async () =>
      init?.method === "POST"
        ? { id: "person", name: "Avery" }
        : { items: [{ id: "org", name: "Northstar" }], total: 1 },
  }));
  vi.stubGlobal("fetch", request);
  renderRecordForm("contacts");
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Avery Parker" },
  });
  await screen.findByRole("option", { name: "Northstar" });
  fireEvent.change(await screen.findByLabelText("Organization"), {
    target: { value: "org" },
  });
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "qualified" },
  });
  fireEvent.submit(
    screen.getByRole("button", { name: "Save" }).closest("form")!,
  );
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      "/api/contacts",
      expect.objectContaining({ method: "POST" }),
    ),
  );
  const createCall = request.mock.calls.find(
    ([, init]) => init?.method === "POST",
  );
  expect(JSON.parse(createCall?.[1].body)).toMatchObject({
    name: "Avery Parker",
    organization_id: "org",
    status: "qualified",
  });
});

test("DEAL-02 stage selection applies the stage probability and creates a deal", async () => {
  const request = vi.fn().mockImplementation(async (url, init) => ({
    ok: true,
    json: async () => {
      if (init?.method === "POST") return { id: "deal", name: "Renewal" };
      if (String(url).includes("/contacts?")) {
        return { items: [{ id: "person", name: "Avery Parker" }], total: 1 };
      }
      return { items: [{ id: "org", name: "Northstar" }], total: 1 };
    },
  }));
  vi.stubGlobal("fetch", request);
  renderRecordForm("deals");
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Renewal" },
  });
  await screen.findByRole("option", { name: "Northstar" });
  fireEvent.change(await screen.findByLabelText("Organization"), {
    target: { value: "org" },
  });
  await screen.findByRole("option", { name: "Avery Parker" });
  fireEvent.change(await screen.findByLabelText("Main contact"), {
    target: { value: "person" },
  });
  fireEvent.change(screen.getByLabelText("Stage"), {
    target: { value: "proposal" },
  });
  expect(screen.getByLabelText("Probability (%)")).toHaveValue(50);
  fireEvent.change(screen.getByLabelText("Expected close date"), {
    target: { value: "2026-08-01" },
  });
  fireEvent.submit(
    screen.getByRole("button", { name: "Save" }).closest("form")!,
  );
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      "/api/deals",
      expect.objectContaining({ method: "POST" }),
    ),
  );
  const createCall = request.mock.calls.find(
    ([, init]) => init?.method === "POST",
  );
  expect(JSON.parse(createCall?.[1].body)).toMatchObject({
    stage: "proposal",
    probability: 50,
    main_contact_id: "person",
  });
});

test("ACT-01 logging an activity sends an occurrence timestamp and subject", async () => {
  const request = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ id: "activity" }),
  });
  vi.stubGlobal("fetch", request);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ActivityForm kind="deals" subjectId="deal-id" close={() => {}} />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "Discuss renewal" },
  });
  fireEvent.change(screen.getByLabelText("Follow-up date"), {
    target: { value: "2026-06-19" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      "/api/activities",
      expect.objectContaining({ method: "POST" }),
    ),
  );
  expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
    type: "note",
    description: "Discuss renewal",
    deal_id: "deal-id",
    follow_up_date: "2026-06-19",
  });
});

test("NAV-04 restoring an archived row is a direct restore action", async () => {
  const request = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ id: "archived", archived_at: null }),
  });
  vi.stubGlobal("fetch", request);
  render(
    <ArchiveButton
      kind="deals"
      row={{ id: "archived", name: "Closed deal", archived_at: "2026-06-01" }}
      refresh={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Restore" }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      "/api/deals/archived/restore",
      expect.objectContaining({ method: "POST" }),
    ),
  );
});

test("NAV-05 contact list searches, filters, sorts, paginates, and edits", async () => {
  const row = {
    id: "person",
    name: "Avery Parker",
    organization_name: "Northstar",
    status: "lead",
  };
  const request = vi.fn().mockImplementation(async (url, init) => ({
    ok: true,
    json: async () => {
      if (init?.method === "PATCH") return row;
      if (String(url).endsWith("/contacts/person")) {
        return { ...row, organization_id: "org", email: "avery@example.com" };
      }
      return { items: [row], total: 2, page: 1, page_size: 1 };
    },
  }));
  vi.stubGlobal("fetch", request);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Records kind="contacts" />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole("link", { name: "Avery Parker" }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search contacts"), {
    target: { value: "Avery" },
  });
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "lead" },
  });
  await waitFor(() =>
    expect(
      request.mock.calls.some(([url]) => String(url).includes("status=lead")),
    ).toBe(true),
  );
  await screen.findByRole("link", { name: "Avery Parker" });
  fireEvent.click(screen.getByRole("button", { name: /Name/ }));
  await screen.findByRole("link", { name: "Avery Parker" });
  await screen.findByRole("button", { name: "Next" });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("link", { name: "Avery Parker" });
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(screen.getByLabelText("Organization")).toBeDisabled();
});

test("NAV-02 contact detail shows archived links and activity timeline actions", async () => {
  const row = {
    id: "person",
    name: "Avery Parker",
    archived_at: "2026-06-01",
    status: "lead",
    organization: { id: "org", name: "Northstar", archived_at: "2026-05-01" },
    deals: [{ id: "deal", name: "Renewal", archived_at: null }],
  };
  const activity = {
    id: "activity",
    entry_type: "activity",
    type: "call",
    description: "Discuss renewal",
    occurred_at: "2026-06-12T10:00:00Z",
    follow_up_date: "2026-06-13",
    done: false,
    archived_at: null,
  };
  const request = vi.fn().mockImplementation(async (url, init) => ({
    ok: true,
    json: async () =>
      init?.method === "PATCH"
        ? { ...activity, done: true }
        : String(url).includes("/timeline")
          ? { items: [activity] }
          : row,
  }));
  vi.stubGlobal("fetch", request);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/contacts/person"]}>
        <Routes>
          <Route path="/contacts/:id" element={<Detail kind="contacts" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole("heading", { name: "Avery Parker Archived" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Northstar" })).toHaveAttribute(
    "href",
    "/organizations/org",
  );
  expect(screen.getByRole("link", { name: "Renewal" })).toHaveAttribute(
    "href",
    "/deals/deal",
  );
  expect(
    screen.queryByRole("button", { name: /Log activity/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: "Done" }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      "/api/activities/activity",
      expect.objectContaining({ method: "PATCH" }),
    ),
  );
});

test("DEAL-01 active deal detail edits fields and logs an activity", async () => {
  const row = {
    id: "deal",
    name: "Renewal",
    stage: "proposal",
    value_cents: 12500,
    probability: 50,
    expected_close_date: "2026-08-01",
    actual_close_date: null,
    archived_at: null,
    organization: { id: "org", name: "Northstar", archived_at: null },
    main_contact: { id: "person", name: "Avery Parker", archived_at: null },
  };
  const events = [
    {
      id: "stage",
      entry_type: "stage_event",
      previous_stage: "new",
      new_stage: "proposal",
      occurred_at: "2026-06-10T10:00:00Z",
    },
    {
      id: "activity",
      entry_type: "activity",
      type: "email",
      description: "Sent details",
      occurred_at: "2026-06-11T10:00:00Z",
      archived_at: null,
      done: false,
    },
  ];
  const request = vi.fn().mockImplementation(async (url, init) => ({
    ok: true,
    json: async () =>
      init?.method === "POST"
        ? { id: "new-activity" }
        : init?.method === "PATCH"
          ? row
          : String(url).includes("/timeline")
            ? { items: events }
            : row,
  }));
  vi.stubGlobal("fetch", request);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/deals/deal"]}>
        <Routes>
          <Route path="/deals/:id" element={<Detail kind="deals" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(
    await screen.findByText("Moved from New to Proposal"),
  ).toBeInTheDocument();
  expect(screen.getByText("Email: Sent details")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Avery Parker" })).toHaveAttribute(
    "href",
    "/contacts/person",
  );
  fireEvent.click(screen.getByRole("button", { name: /Log activity/ }));
  expect(await screen.findByRole("dialog")).toHaveTextContent("Log activity");
});
