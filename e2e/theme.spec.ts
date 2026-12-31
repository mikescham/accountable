import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-12T12:00:00Z"));
});

const sections = [
  ["/", "Dashboard"],
  ["/organizations", "Organizations"],
  ["/contacts", "Contacts"],
  ["/deals", "Deals"],
  ["/pipeline", "Pipeline"],
] as const;

async function expectMode(
  page: import("@playwright/test").Page,
  dark: boolean,
) {
  await expect(page.getByRole("button", { name: "Dark mode" })).toHaveAttribute(
    "aria-pressed",
    String(dark),
  );
  await expect(page.locator("html")).toHaveAttribute(
    "data-theme",
    dark ? "dark" : "light",
  );
  expect(
    await page
      .locator("html")
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe(dark ? "rgb(4, 35, 46)" : "rgb(240, 244, 245)");
  expect(
    await page
      .locator(".panel")
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe(dark ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)");
}

test("empty preference starts light despite dark device and remembers both choices", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expectMode(page, false);
  for (const dark of [true, false]) {
    await page.getByRole("button", { name: "Dark mode" }).click();
    await expectMode(page, dark);
    for (const [path, heading] of sections) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await expectMode(page, dark);
    }
    await page.reload();
    await expectMode(page, dark);
    await page.emulateMedia({ colorScheme: dark ? "light" : "dark" });
    await expectMode(page, dark);
  }
});

test("toggle works from keyboard and preserves route and search input", async ({
  page,
}) => {
  await page.goto("/contacts");
  await expect(
    page.getByRole("heading", { name: "Contacts", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search contacts").fill("Avery");
  const toggle = page.getByRole("button", { name: "Dark mode" });
  await toggle.focus();
  await expect(toggle).toBeFocused();
  expect(
    await toggle.evaluate((element) => getComputedStyle(element).outlineStyle),
  ).not.toBe("none");
  await page.keyboard.press("Enter");
  await expectMode(page, true);
  await expect(page.getByLabel("Search contacts")).toHaveValue("Avery");
  await expect(page).toHaveURL(/\/contacts$/);
  await page.keyboard.press("Space");
  await expectMode(page, false);
  await expect(page.getByLabel("Search contacts")).toHaveValue("Avery");
});

test("shared toggle appears on detail and archived views after direct loads", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Theme organization" },
    })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: { name: "Theme contact", organization_id: org.id, status: "lead" },
    })
  ).json();
  const deal = await (
    await request.post("/api/deals", {
      data: {
        name: "Theme deal",
        organization_id: org.id,
        main_contact_id: contact.id,
        stage: "new",
        value_cents: 10000,
        expected_close_date: "2026-07-01",
      },
    })
  ).json();
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Dark mode" }).click();
  for (const path of [
    `/organizations/${org.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
  ]) {
    await page.goto(path);
    await expectMode(page, true);
  }
  for (const path of ["/organizations", "/contacts", "/deals"]) {
    await page.goto(path);
    await page.getByRole("button", { name: "Show archived" }).click();
    await expectMode(page, true);
  }
});

test("dialogs, validation and request errors follow the selected palette", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Dark mode" }).click();
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
  ).toBe("rgb(0, 0, 0)");
  await dialog.getByRole("textbox", { name: "Name" }).fill("Keep this value");
  await page.route("**/api/organizations", (route) => {
    if (route.request().method() === "POST")
      return route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          code: "invalid",
          message: "Check the name",
          fields: { name: "Name unavailable" },
        }),
      });
    return route.continue();
  });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Check the name");
  await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue(
    "Keep this value",
  );
  expect(
    await dialog
      .getByRole("alert")
      .evaluate((element) => getComputedStyle(element).color),
  ).toBe("rgb(255, 155, 179)");
});

test("chart tooltips, empty lists, badges and drag preview use dark colors", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Dark mode" }).click();
  await page.locator(".recharts-bar-rectangle").first().hover();
  const tooltip = page.locator(".recharts-tooltip-wrapper").first();
  await expect(tooltip).toBeVisible();
  expect(
    await tooltip
      .locator(".recharts-default-tooltip")
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe("rgb(16, 43, 52)");

  await page.goto("/organizations");
  await page
    .getByLabel("Search organizations")
    .fill("theme-no-such-organization");
  await expect(page.getByText("No organizations found.")).toBeVisible();
  await expectMode(page, true);

  await page.goto("/pipeline");
  await expect(page.getByText("Late", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByText("Archived", { exact: true }).first(),
  ).toBeVisible();
  const cards = page.locator("article.deal-card");
  const from = await cards.first().locator(".drag").boundingBox();
  const to = await cards.nth(1).boundingBox();
  if (!from || !to) throw new Error("Pipeline cards are not visible");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 20,
  });
  const preview = page.locator(".drag-preview");
  await expect(preview).toBeVisible();
  expect(
    await preview.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
  ).toBe("rgb(0, 0, 0)");
  await page.mouse.up();
});
