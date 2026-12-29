import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-12T12:00:00Z"));
});

test("QA-01 starts the application and loads each section", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  for (const name of ["Organizations", "Contacts", "Deals", "Pipeline"]) {
    await page.getByRole("navigation").getByRole("link", { name }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("region", { name: "Stage breakdown" }),
  ).toBeVisible();
  const response = await page.request.get("/api/health");
  expect(await response.json()).toEqual({ status: "ok" });
});

test("API-02 create, edit, archive and restore an organization", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Browser Company");
  await page.getByLabel("Industry").fill("Testing");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("link", { name: "Browser Company" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Browser Company" }).click();
  await expect(
    page.getByRole("heading", { name: "Browser Company" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Browser Updated");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("heading", { name: "Browser Updated" }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("Archived", { exact: true })).toHaveCount(0);
});

test("ACT-03 and PIPE-02 manage follow-up and move a deal", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Workflow Company");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("link", { name: "Workflow Company" }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Contacts" })
    .click();
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Workflow Person");
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Organization" })
    .selectOption({ label: "Workflow Company" });
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("link", { name: "Workflow Person" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Workflow Person" }).click();
  await expect(
    page.getByRole("heading", { name: "Workflow Person" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Contacts" }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Description").fill("Call workflow person");
  await page.getByLabel("Follow-up date").fill("2000-01-01");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Note: Call workflow person")).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Dashboard" })
    .click();
  await expect(
    page.getByRole("button", { name: "Mark Call workflow person done" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mark Call workflow person done" })
    .click();
  await expect(
    page.getByRole("button", { name: "Mark Call workflow person done" }),
  ).toHaveCount(0);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Deals" })
    .click();
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Workflow Deal");
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Organization" })
    .selectOption({ label: "Workflow Company" });
  await page
    .getByLabel("Main contact")
    .selectOption({ label: "Workflow Person" });
  await page.getByLabel("Value (USD)").fill("101.00");
  await page.getByLabel("Expected close date").fill("2030-01-01");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Workflow Deal" })).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Pipeline" })
    .click();
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Workflow Deal" }) });
  await card.getByText("Move deal").click();
  await card.getByLabel("Stage").selectOption("won");
  await card.getByRole("button", { name: "Move", exact: true }).click();
  await expect(
    page
      .locator(".pipeline-column")
      .filter({ has: page.getByRole("heading", { name: /Won/ }) })
      .getByRole("link", { name: "Workflow Deal" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page
      .locator(".pipeline-column")
      .filter({ has: page.getByRole("heading", { name: /Won/ }) })
      .getByRole("link", { name: "Workflow Deal" }),
  ).toBeVisible();
});

test("PIPE-02 dragging within a card does not reorder it", async ({ page }) => {
  await page.goto("/pipeline");
  const newColumn = page
    .locator(".pipeline-column")
    .filter({ has: page.getByRole("heading", { name: /^New/ }) });
  await expect(newColumn.locator("article").first()).toBeVisible();
  const before = (
    await (await page.request.get("/api/pipeline")).json()
  ).columns
    .find((c: { stage: string }) => c.stage === "new")
    .deals.map((d: { id: string }) => d.id);
  expect(before.length).toBeGreaterThan(1);
  const handle = newColumn
    .locator("article")
    .first()
    .getByRole("button", { name: /^Drag/ });
  const box = await handle.boundingBox();
  if (!box) throw new Error("Drag handle is not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 7, box.y + box.height / 2 + 2, {
    steps: 3,
  });
  await page.mouse.up();
  const after = (await (await page.request.get("/api/pipeline")).json()).columns
    .find((c: { stage: string }) => c.stage === "new")
    .deals.map((d: { id: string }) => d.id);
  expect(after).toEqual(before);
});

test("QA-06 normal navigation uses only local resources", async ({ page }) => {
  const external: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.url().includes("/api/") && response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost")
      await route.continue();
    else {
      external.push(url.href);
      await route.abort();
    }
  });
  await page.goto("/");
  for (const name of ["Organizations", "Contacts", "Deals", "Pipeline"]) {
    await page.getByRole("navigation").getByRole("link", { name }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Organizations" })
    .click();
  await page.getByRole("button", { name: "Add organization" }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Name" })
    .fill("Offline workflow org");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("link", { name: "Offline workflow org" }),
  ).toBeVisible();
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test("ACT-02 archived subjects retain independently manageable activities", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Archived parent org" },
    })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: {
        name: "Archived parent",
        organization_id: org.id,
        status: "lead",
      },
    })
  ).json();
  const activity = await (
    await request.post("/api/activities", {
      data: {
        type: "call",
        contact_id: contact.id,
        description: "Existing follow-up",
        occurred_at: "2026-06-01T12:00:00Z",
        follow_up_date: "2000-01-01",
      },
    })
  ).json();
  expect(
    (await request.post(`/api/contacts/${contact.id}/archive`)).ok(),
  ).toBeTruthy();
  await page.goto(`/contacts/${contact.id}`);
  await expect(
    page.getByRole("heading", { name: /Archived parent/ }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Log activity" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Edit", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Description").fill("Edited under archive");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Call: Edited under archive")).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Dashboard" })
    .click();
  const task = page
    .locator(".task")
    .filter({ hasText: "Edited under archive" });
  await expect(task.getByText("Archived", { exact: true })).toBeVisible();
  await task
    .getByRole("button", { name: "Mark Edited under archive done" })
    .click();
  await expect(task).toHaveCount(0);
  const saved = await (
    await request.get(`/api/activities/${activity.id}`)
  ).json();
  expect(saved.done).toBe(true);
});

test("VIS-05 record dialog keeps keyboard focus and Escape cancels", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => !!document.activeElement?.closest("dialog")),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("PIPE-02 drag inserts across stages and into an empty column", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", { data: { name: "Drag org" } })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: { name: "Drag contact", organization_id: org.id, status: "lead" },
    })
  ).json();
  async function makeDeal(name: string, stage: string) {
    return (
      await request.post("/api/deals", {
        data: {
          name,
          organization_id: org.id,
          main_contact_id: contact.id,
          stage,
          value_cents: 1000,
          expected_close_date: "2030-01-01",
        },
      })
    ).json();
  }
  const first = await makeDeal("Drag first", "new");
  const second = await makeDeal("Drag target", "proposal");
  const initial = await (await request.get("/api/pipeline")).json();
  for (const deal of initial.columns.find(
    (c: { stage: string }) => c.stage === "lost",
  ).deals)
    await request.post(`/api/deals/${deal.id}/archive`);
  await page.goto("/pipeline");
  const firstCard = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Drag first" }) });
  const targetCard = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Drag target" }) });
  async function drag(
    source: ReturnType<typeof page.locator>,
    target: ReturnType<typeof page.locator>,
    expectTargetShift = false,
  ) {
    await source.scrollIntoViewIfNeeded();
    await target.scrollIntoViewIfNeeded();
    let from = await source.boundingBox();
    let to = await target.boundingBox();
    if (!from || !to) throw new Error("Drag endpoints are not visible");
    const overflow =
      from.y + from.height - (page.viewportSize()?.height ?? 800) + 40;
    if (overflow > 0) {
      await page.evaluate((delta) => window.scrollBy(0, delta), overflow);
      from = await source.boundingBox();
      to = await target.boundingBox();
      if (!from || !to) throw new Error("Drag endpoints disappeared");
    }
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
      steps: 20,
    });
    const preview = page.locator(".drag-preview");
    await expect(preview).toBeVisible();
    const previewBox = await preview.boundingBox();
    expect(previewBox).not.toBeNull();
    const previewCenter = previewBox!.x + previewBox!.width / 2;
    expect(previewCenter).toBeGreaterThan(to.x);
    expect(previewCenter).toBeLessThan(to.x + to.width);
    if (expectTargetShift) {
      await expect
        .poll(async () => (await target.boundingBox())?.y ?? 0)
        .toBeGreaterThan(to.y + 20);
    }
    await page.mouse.up();
  }
  await drag(
    firstCard.getByRole("button", { name: "Drag Drag first" }),
    targetCard,
    true,
  );
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/deals/${first.id}`)).json()).stage,
    )
    .toBe("proposal");
  let pipeline = await (await request.get("/api/pipeline")).json();
  const proposal = pipeline.columns
    .find((c: { stage: string }) => c.stage === "proposal")
    .deals.map((d: { id: string }) => d.id);
  expect(proposal.indexOf(first.id)).toBeLessThan(proposal.indexOf(second.id));
  await page.waitForLoadState("networkidle");
  const lost = page
    .locator(".pipeline-column")
    .filter({ has: page.getByRole("heading", { name: /^Lost/ }) });
  await drag(
    firstCard.getByRole("button", { name: "Drag Drag first" }),
    lost.getByRole("button", { name: "Add deal" }),
  );
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/deals/${first.id}`)).json()).stage,
    )
    .toBe("lost");
  pipeline = await (await request.get("/api/pipeline")).json();
  expect(
    pipeline.columns
      .find((c: { stage: string }) => c.stage === "lost")
      .deals.map((d: { id: string }) => d.id),
  ).toEqual([first.id]);
  await page.reload();
  await expect(lost.getByRole("link", { name: "Drag first" })).toBeVisible();
});

test("PIPE-02 restored deal appends without changing closed state or events", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Restore stage org" },
    })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: {
        name: "Restore stage contact",
        organization_id: org.id,
        status: "lead",
      },
    })
  ).json();
  async function deal(name: string) {
    return (
      await request.post("/api/deals", {
        data: {
          name,
          organization_id: org.id,
          main_contact_id: contact.id,
          stage: "won",
          value_cents: 501,
          probability: 37,
          expected_close_date: "2030-01-01",
        },
      })
    ).json();
  }
  const first = await deal("Restore first");
  const second = await deal("Restore second");
  await request.post(`/api/deals/${first.id}/archive`);
  await request.post(`/api/organizations/${org.id}/archive`);
  await request.post(`/api/contacts/${contact.id}/archive`);
  await page.goto(`/deals/${first.id}`);
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(
    page.getByRole("heading", { name: "Restore first" }),
  ).toBeVisible();
  const saved = await (await request.get(`/api/deals/${first.id}`)).json();
  expect(saved.stage).toBe("won");
  expect(saved.probability).toBe(37);
  expect(saved.actual_close_date).toBe(first.actual_close_date);
  expect(saved.organization_id).toBe(org.id);
  expect(saved.main_contact_id).toBe(contact.id);
  const timeline = await (
    await request.get(`/api/deals/${first.id}/timeline`)
  ).json();
  expect(
    timeline.items.filter(
      (e: { entry_type: string }) => e.entry_type === "stage_event",
    ),
  ).toHaveLength(0);
  const column = (
    await (await request.get("/api/pipeline")).json()
  ).columns.find((c: { stage: string }) => c.stage === "won").deals;
  expect(
    column.findIndex((d: { id: string }) => d.id === second.id),
  ).toBeLessThan(column.findIndex((d: { id: string }) => d.id === first.id));
  await page.goto("/pipeline");
  await page.reload();
  await expect(page.getByRole("link", { name: "Restore first" })).toBeVisible();
});

test("API-07 rejected fixed and mismatched links leave the deal unchanged", async ({
  request,
}) => {
  const one = await (
    await request.post("/api/organizations", { data: { name: "Fixed one" } })
  ).json();
  const two = await (
    await request.post("/api/organizations", { data: { name: "Fixed two" } })
  ).json();
  const first = await (
    await request.post("/api/contacts", {
      data: { name: "Fixed first", organization_id: one.id, status: "lead" },
    })
  ).json();
  const wrong = await (
    await request.post("/api/contacts", {
      data: { name: "Fixed wrong", organization_id: two.id, status: "lead" },
    })
  ).json();
  const deal = await (
    await request.post("/api/deals", {
      data: {
        name: "Fixed deal",
        organization_id: one.id,
        main_contact_id: first.id,
        stage: "new",
        value_cents: 100,
        expected_close_date: "2030-01-01",
      },
    })
  ).json();
  expect(
    (
      await request.patch(`/api/deals/${deal.id}`, {
        data: { organization_id: two.id },
      })
    ).status(),
  ).toBe(422);
  expect(
    (
      await request.patch(`/api/deals/${deal.id}`, {
        data: { main_contact_id: wrong.id },
      })
    ).status(),
  ).toBe(422);
  const saved = await (await request.get(`/api/deals/${deal.id}`)).json();
  expect(saved.organization_id).toBe(one.id);
  expect(saved.main_contact_id).toBe(first.id);
});

test("PIPE-02 same-stage drag keeps manual probability and creates no event", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", { data: { name: "Order org" } })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: { name: "Order contact", organization_id: org.id, status: "lead" },
    })
  ).json();
  async function make(name: string) {
    return (
      await request.post("/api/deals", {
        data: {
          name,
          organization_id: org.id,
          main_contact_id: contact.id,
          stage: "qualified",
          value_cents: 100,
          probability: 37,
          expected_close_date: "2030-01-01",
        },
      })
    ).json();
  }
  const a = await make("Order alpha");
  const b = await make("Order beta");
  const c = await make("Order gamma");
  await page.goto("/pipeline");
  const source = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Order gamma" }) })
    .getByRole("button", { name: "Drag Order gamma" });
  const target = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Order alpha" }) });
  await source.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  let from = await source.boundingBox();
  let to = await target.boundingBox();
  if (!from || !to) throw new Error("Drag endpoints missing");
  const overflow = from.y + from.height - 760;
  if (overflow > 0) {
    await page.evaluate((delta) => window.scrollBy(0, delta), overflow);
    from = await source.boundingBox();
    to = await target.boundingBox();
  }
  if (!from || !to) throw new Error("Drag endpoints disappeared");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 20,
  });
  await page.mouse.up();
  await expect
    .poll(async () => {
      const board = await (await request.get("/api/pipeline")).json();
      return board.columns
        .find((col: { stage: string }) => col.stage === "qualified")
        .deals.filter((d: { id: string }) => [a.id, b.id, c.id].includes(d.id))
        .map((d: { id: string }) => d.id);
    })
    .toEqual([c.id, a.id, b.id]);
  const saved = await (await request.get(`/api/deals/${c.id}`)).json();
  expect(saved.probability).toBe(37);
  expect(
    (await (await request.get(`/api/deals/${c.id}/timeline`)).json()).items,
  ).toHaveLength(0);
  await page.reload();
  await expect(page.getByRole("link", { name: "Order gamma" })).toBeVisible();
});

test("CON-01 contact search, sort, status and restore workflow", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Contact workflow org" },
    })
  ).json();
  await page.goto("/contacts");
  for (const [name, status] of [
    ["Search Zulu", "lead"],
    ["Search Alpha", "customer"],
    ["Search Middle", "lead"],
    ["Search Qualified", "qualified"],
  ]) {
    await page.getByRole("button", { name: "Add contact" }).click();
    const dialog = page.getByRole("dialog", { name: "Add contact" });
    await dialog.getByRole("textbox", { name: "Name" }).fill(name);
    await dialog
      .getByRole("combobox", { name: "Organization" })
      .selectOption(org.id);
    await dialog.getByRole("combobox", { name: "Status" }).selectOption(status);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);
  }
  await page.getByLabel("Search contacts").fill("Search ");
  await expect(page.getByText("4 results")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Status" })
    .selectOption("qualified");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr").first()).toContainText(
    "Search Qualified",
  );
  await page.getByRole("combobox", { name: "Status" }).selectOption("customer");
  await expect(page.locator("tbody tr").first()).toContainText("Search Alpha");
  await page.getByRole("combobox", { name: "Status" }).selectOption("lead");
  await expect(page.getByText("2 results")).toBeVisible();
  const firstRow = page.locator("tbody tr").first();
  await expect(firstRow).toContainText("Search Middle");
  await page.getByRole("button", { name: /Name/ }).click();
  await expect(page.locator("tbody tr").first()).toContainText("Search Zulu");
  await page.getByRole("link", { name: "Search Zulu" }).click();
  await expect(
    page.getByRole("heading", { name: "Search Zulu" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(
    page.getByRole("dialog").getByRole("combobox", { name: "Organization" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancel" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("Archived", { exact: true })).toHaveCount(0);
});

test("DASH-01 dashboard and board agree after won and archive changes", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Dashboard metric org" },
    })
  ).json();
  const person = await (
    await request.post("/api/contacts", {
      data: {
        name: "Dashboard metric contact",
        organization_id: org.id,
        status: "lead",
      },
    })
  ).json();
  const deal = await (
    await request.post("/api/deals", {
      data: {
        name: "Dashboard metric deal",
        organization_id: org.id,
        main_contact_id: person.id,
        stage: "new",
        value_cents: 101,
        probability: 50,
        expected_close_date: "2030-01-01",
      },
    })
  ).json();
  const currency = (cents: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(cents / 100);
  await page.goto("/");
  let apiDashboard = await (await request.get("/api/dashboard")).json();
  await expect(
    page.locator(".metric").filter({ hasText: "Open pipeline" }),
  ).toContainText(currency(apiDashboard.open_value_cents));
  await expect(
    page.locator(".metric").filter({ hasText: "Expected revenue" }),
  ).toContainText(currency(apiDashboard.expected_cents));
  await expect(
    page.locator(".metric").filter({ hasText: "Open deals" }),
  ).toContainText(String(apiDashboard.open_count));
  await expect(
    page.locator(".metric").filter({ hasText: "Overdue follow-ups" }),
  ).toContainText(String(apiDashboard.overdue_count));
  expect(apiDashboard.won_months).toHaveLength(6);
  for (const month of apiDashboard.won_months) {
    await expect(
      page.getByText(`${month.month}: ${currency(month.value_cents)}`, {
        exact: true,
      }),
    ).toHaveCount(1);
    await expect(
      page.getByText(`${month.month}: ${month.count} won`, { exact: true }),
    ).toHaveCount(1);
  }
  for (const [index, stage] of apiDashboard.funnel.entries()) {
    await expect(page.locator(".funnel-legend > div").nth(index)).toContainText(
      currency(stage.value_cents),
    );
  }
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Pipeline" })
    .click();
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Dashboard metric deal" }) });
  await card.getByText("Move deal").click();
  await card.getByLabel("Stage").selectOption("won");
  await card.getByRole("button", { name: "Move", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/deals/${deal.id}`)).json()).stage,
    )
    .toBe("won");
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Dashboard" })
    .click();
  apiDashboard = await (await request.get("/api/dashboard")).json();
  await expect(
    page.locator(".metric").filter({ hasText: "Open pipeline" }),
  ).toContainText(currency(apiDashboard.open_value_cents));
  await expect(
    page.getByText(
      `2026-06: ${currency(apiDashboard.won_months.at(-1).value_cents)}`,
      { exact: true },
    ),
  ).toHaveCount(1);
  const history = apiDashboard.won_months;
  await page.goto(`/deals/${deal.id}`);
  await expect(
    page.getByRole("heading", { name: "Dashboard metric deal" }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  expect(
    (await (await request.get("/api/dashboard")).json()).won_months,
  ).toEqual(history);
  expect(
    (await (await request.get("/api/pipeline")).json()).columns[4].deals.some(
      (card: { id: string }) => card.id === deal.id,
    ),
  ).toBe(false);

  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.getByText("Archived", { exact: true })).toHaveCount(0);
  expect(
    (await (await request.get("/api/dashboard")).json()).won_months,
  ).toEqual(history);
  expect(
    (await (await request.get("/api/pipeline")).json()).columns[4].deals.some(
      (card: { id: string }) => card.id === deal.id,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByRole("combobox", { name: "Stage" }).selectOption("lost");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Lost", { exact: true })).toBeVisible();
  const afterLoss = (await (await request.get("/api/dashboard")).json())
    .won_months;
  expect(afterLoss.at(-1).count).toBe(history.at(-1).count - 1);
  expect(afterLoss.at(-1).value_cents).toBe(history.at(-1).value_cents - 101);
  expect(
    (await (await request.get("/api/pipeline")).json()).columns[5].deals.some(
      (card: { id: string }) => card.id === deal.id,
    ),
  ).toBe(true);
});

test("PIPE-03 move menu supports keyboard stage and position changes", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", { data: { name: "Keyboard org" } })
  ).json();
  const person = await (
    await request.post("/api/contacts", {
      data: {
        name: "Keyboard contact",
        organization_id: org.id,
        status: "lead",
      },
    })
  ).json();
  const deal = await (
    await request.post("/api/deals", {
      data: {
        name: "Keyboard deal",
        organization_id: org.id,
        main_contact_id: person.id,
        stage: "new",
        value_cents: 250,
        expected_close_date: "2030-01-01",
      },
    })
  ).json();
  await page.goto("/pipeline");
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Keyboard deal" }) });
  const summary = card.getByText("Move deal");
  await summary.focus();
  await page.keyboard.press("Enter");
  const stage = card.getByLabel("Stage");
  await stage.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await card.getByLabel("Position").focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("2");
  await card.getByRole("button", { name: "Move", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/deals/${deal.id}`)).json()).stage,
    )
    .toBe("lost");
  const saved = await (await request.get(`/api/deals/${deal.id}`)).json();
  expect(saved.probability).toBe(0);
  expect(saved.actual_close_date).toBe("2026-06-12");
  const lost = (await (await request.get("/api/pipeline")).json()).columns.find(
    (column: { stage: string }) => column.stage === "lost",
  ).deals;
  expect(lost.findIndex((item: { id: string }) => item.id === deal.id)).toBe(1);
});

test("PIPE-05 add deal from every pipeline stage", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Column creation org" },
    })
  ).json();
  await request.post("/api/contacts", {
    data: {
      name: "Column creation contact",
      organization_id: org.id,
      status: "lead",
    },
  });
  await page.goto("/pipeline");
  for (const stage of [
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]) {
    const column = page.locator(".pipeline-column").filter({
      has: page.getByRole("heading", { name: new RegExp(`^${stage}`) }),
    });
    await column.getByRole("button", { name: "Add deal" }).click();
    const dialog = page.getByRole("dialog", { name: "Add deal" });
    await dialog
      .getByLabel("Name", { exact: true })
      .fill(`Created in ${stage}`);
    await dialog
      .getByRole("combobox", { name: "Organization" })
      .selectOption({ label: "Column creation org" });
    await dialog
      .getByRole("combobox", { name: "Main contact" })
      .selectOption({ label: "Column creation contact" });
    await expect(dialog.getByRole("combobox", { name: "Stage" })).toHaveValue(
      stage.toLowerCase(),
    );
    await dialog.getByLabel("Value (USD)").fill("10.00");
    await dialog.getByLabel("Expected close date").fill("2030-01-01");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(
      column.getByRole("link", { name: `Created in ${stage}` }),
    ).toBeVisible();
    const rows = (
      await (await request.get(`/api/deals?q=Created%20in%20${stage}`)).json()
    ).items;
    expect(rows[0].stage).toBe(stage.toLowerCase());
    expect(rows[0].actual_close_date).toBe(
      ["Won", "Lost"].includes(stage) ? "2026-06-12" : null,
    );
  }
});

test("DEAL-03 edit probability and stage while retaining fixed organization", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Deal edit org" },
    })
  ).json();
  const other = await (
    await request.post("/api/organizations", {
      data: { name: "Other edit org" },
    })
  ).json();
  await request.post("/api/contacts", {
    data: {
      name: "Deal edit contact",
      organization_id: org.id,
      status: "lead",
    },
  });
  await request.post("/api/contacts", {
    data: {
      name: "Wrong edit contact",
      organization_id: other.id,
      status: "lead",
    },
  });
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  let dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByRole("textbox", { name: "Name" }).fill("Editable deal");
  await dialog
    .getByRole("combobox", { name: "Organization" })
    .selectOption(org.id);
  await expect(
    dialog.getByRole("option", { name: "Deal edit contact" }),
  ).toHaveCount(1);
  await expect(
    dialog.getByRole("option", { name: "Wrong edit contact" }),
  ).toHaveCount(0);
  await dialog
    .getByRole("combobox", { name: "Main contact" })
    .selectOption({ label: "Deal edit contact" });
  await dialog.getByLabel("Value (USD)").fill("25.00");
  await dialog.getByLabel("Probability (%)").fill("42");
  await dialog.getByLabel("Expected close date").fill("2026-06-01");
  await dialog.getByRole("button", { name: "Save" }).click();
  const row = page
    .locator("tr")
    .filter({ has: page.getByRole("link", { name: "Editable deal" }) });
  await expect(row.getByText("Late", { exact: true })).toBeVisible();
  await row.getByRole("link", { name: "Editable deal" }).click();
  await expect(
    page.getByRole("heading", { name: "Editable deal" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Edit deal" });
  await expect(
    dialog.getByRole("combobox", { name: "Organization" }),
  ).toBeDisabled();
  await dialog.getByLabel("Probability (%)").fill("33");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("33%", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByRole("combobox", { name: "Stage" }).selectOption("won");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("100");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("2026-06-12", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByRole("combobox", { name: "Stage" }).selectOption("new");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("2026-06-12", { exact: true })).toHaveCount(0);
});

for (const subjectKind of ["contacts", "deals"] as const) {
  test(`ACT-01 activity log, edit, archive and restore on ${subjectKind}`, async ({
    page,
    request,
  }) => {
    const org = await (
      await request.post("/api/organizations", {
        data: { name: `Activity ${subjectKind} org` },
      })
    ).json();
    const person = await (
      await request.post("/api/contacts", {
        data: {
          name: `Activity ${subjectKind} contact`,
          organization_id: org.id,
          status: "lead",
        },
      })
    ).json();
    const deal = await (
      await request.post("/api/deals", {
        data: {
          name: `Activity ${subjectKind} deal`,
          organization_id: org.id,
          main_contact_id: person.id,
          stage: "new",
          value_cents: 100,
          expected_close_date: "2030-01-01",
        },
      })
    ).json();
    const id = subjectKind === "contacts" ? person.id : deal.id;
    await page.goto(`/${subjectKind}/${id}`);
    for (const type of ["note", "call", "email"]) {
      await page.getByRole("button", { name: "Log activity" }).click();
      const dialog = page.getByRole("dialog", { name: "Log activity" });
      await dialog.getByLabel("Type").selectOption(type);
      await dialog
        .getByLabel("Description")
        .fill(`${subjectKind} ${type} item`);
      if (type === "email")
        await dialog.getByLabel("Follow-up date").fill("2026-06-11");
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(
        page.getByText(
          `${type[0].toUpperCase() + type.slice(1)}: ${subjectKind} ${type} item`,
        ),
      ).toBeVisible();
    }
    let event = page
      .locator(".event")
      .filter({ hasText: `${subjectKind} email item` });
    await event.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Description").fill(`${subjectKind} revised email`);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Save" })
      .click();
    event = page
      .locator(".event")
      .filter({ hasText: `${subjectKind} revised email` });
    await expect(event).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await event.getByRole("button", { name: "Archive" }).click();
    await expect(event).toHaveCount(0);
    expect(
      (await (await request.get("/api/dashboard")).json()).overdue.some(
        (item: { description: string }) =>
          item.description === `${subjectKind} revised email`,
      ),
    ).toBe(false);
    await page.getByRole("button", { name: "Archived activity" }).click();
    event = page
      .locator(".event")
      .filter({ hasText: `${subjectKind} revised email` });
    await event.getByRole("button", { name: "Restore" }).click();
    await page.getByRole("button", { name: "Active activity" }).click();
    event = page
      .locator(".event")
      .filter({ hasText: `${subjectKind} revised email` });
    await event.getByRole("button", { name: "Done", exact: true }).click();
    await expect(event.getByText(/Done/)).toBeVisible();
  });
}

test("ACT-02 archived deal keeps activity edit, archive, restore and Done", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Archived deal org" },
    })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: {
        name: "Archived deal contact",
        organization_id: org.id,
        status: "lead",
      },
    })
  ).json();
  const deal = await (
    await request.post("/api/deals", {
      data: {
        name: "Archived deal parent",
        organization_id: org.id,
        main_contact_id: contact.id,
        stage: "proposal",
        value_cents: 100,
        expected_close_date: "2030-01-01",
      },
    })
  ).json();
  const activity = await (
    await request.post("/api/activities", {
      data: {
        type: "email",
        deal_id: deal.id,
        description: "Archived deal follow-up",
        occurred_at: "2026-06-11T12:00:00Z",
        follow_up_date: "2026-06-12",
      },
    })
  ).json();
  await request.post(`/api/deals/${deal.id}/archive`);
  await page.goto(`/deals/${deal.id}`);
  await expect(
    page.getByRole("heading", { name: /Archived deal parent/ }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Log activity" })).toHaveCount(
    0,
  );
  let event = page
    .locator(".event")
    .filter({ hasText: "Archived deal follow-up" });
  await event.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Description").fill("Edited archived deal follow-up");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  event = page
    .locator(".event")
    .filter({ hasText: "Edited archived deal follow-up" });
  page.once("dialog", (dialog) => dialog.accept());
  await event.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("button", { name: "Archived activity" }).click();
  await page
    .locator(".event")
    .filter({ hasText: "Edited archived deal follow-up" })
    .getByRole("button", { name: "Restore" })
    .click();
  await page.getByRole("button", { name: "Active activity" }).click();
  await page
    .locator(".event")
    .filter({ hasText: "Edited archived deal follow-up" })
    .getByRole("button", { name: "Done" })
    .click();
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/activities/${activity.id}`)).json())
          .done,
    )
    .toBe(true);
});

test("NAV-03 organization search and sorting cover all pages", async ({
  page,
  request,
}) => {
  for (let i = 0; i < 27; i++) {
    const response = await request.post("/api/organizations", {
      data: { name: `Pagination ${String(i).padStart(2, "0")}` },
    });
    expect(response.status()).toBe(201);
  }
  await page.goto("/organizations");
  await page.getByLabel("Search organizations").fill("Pagination");
  await expect(page.getByText("27 results · Page 1")).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(25);
  await expect(page.locator("tbody tr").first()).toContainText("Pagination 00");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("27 results · Page 2")).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody tr").first()).toContainText("Pagination 25");
  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: /Name/ }).click();
  await expect(page.locator("tbody tr").first()).toContainText("Pagination 26");
});

test("PIPE-04 failed move restores the previous board and shows an error", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", { data: { name: "Rollback org" } })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: {
        name: "Rollback contact",
        organization_id: org.id,
        status: "lead",
      },
    })
  ).json();
  const deal = await (
    await request.post("/api/deals", {
      data: {
        name: "Rollback deal",
        organization_id: org.id,
        main_contact_id: contact.id,
        stage: "new",
        value_cents: 500,
        probability: 37,
        expected_close_date: "2030-01-01",
      },
    })
  ).json();
  await page.route(`**/api/deals/${deal.id}/move`, (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        code: "conflict",
        message: "Move rejected",
        fields: {},
      }),
    }),
  );
  await page.goto("/pipeline");
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("link", { name: "Rollback deal" }) });
  await card.getByText("Move deal").click();
  await card.getByLabel("Stage").selectOption("won");
  await card.getByRole("button", { name: "Move", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Move rejected");
  const newColumn = page
    .locator(".pipeline-column")
    .filter({ has: page.getByRole("heading", { name: /^New/ }) });
  await expect(
    newColumn.getByRole("link", { name: "Rollback deal" }),
  ).toBeVisible();
  const saved = await (await request.get(`/api/deals/${deal.id}`)).json();
  expect(saved.stage).toBe("new");
  expect(saved.probability).toBe(37);
  await page.reload();
  await expect(
    newColumn.getByRole("link", { name: "Rollback deal" }),
  ).toBeVisible();
});
