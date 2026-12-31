import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-12T12:00:00Z"));
});

const viewports = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];
async function audit(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      description: v.description,
      nodes: v.nodes.map((n) => n.html),
    })),
  ).toEqual([]);
}
for (const [path, title] of [
  ["/", "Dashboard"],
  ["/organizations", "Organizations"],
  ["/contacts", "Contacts"],
  ["/deals", "Deals"],
  ["/pipeline", "Pipeline"],
]) {
  test(`VIS-05 ${title} passes automated accessibility checks in both modes and desktop sizes`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("status")).toHaveCount(0);
    for (const mode of ["light", "dark"]) {
      if (mode === "dark")
        await page.getByRole("button", { name: "Dark mode" }).click();
      for (const size of viewports) {
        await page.setViewportSize(size);
        await audit(page);
      }
    }
  });
}

test("VIS-05 detail and activity dialog pass automated accessibility checks", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Audit organization" },
    })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: { name: "Audit contact", organization_id: org.id, status: "lead" },
    })
  ).json();
  await page.goto(`/contacts/${contact.id}`);
  await expect(
    page.getByRole("heading", { name: "Audit contact" }),
  ).toBeVisible();
  for (const mode of ["light", "dark"]) {
    if (mode === "dark")
      await page.getByRole("button", { name: "Dark mode" }).click();
    for (const size of viewports) {
      await page.setViewportSize(size);
      await audit(page);
    }
    await page.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    for (const size of viewports) {
      await page.setViewportSize(size);
      await audit(page);
    }
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("VIS-05 organization and deal details, archived lists and record dialog pass in both modes", async ({
  page,
  request,
}) => {
  const org = await (
    await request.post("/api/organizations", {
      data: { name: "Theme audit organization" },
    })
  ).json();
  const contact = await (
    await request.post("/api/contacts", {
      data: {
        name: "Theme audit contact",
        organization_id: org.id,
        status: "lead",
      },
    })
  ).json();
  const deal = await (
    await request.post("/api/deals", {
      data: {
        name: "Theme audit deal",
        organization_id: org.id,
        main_contact_id: contact.id,
        stage: "new",
        value_cents: 10000,
        expected_close_date: "2026-07-01",
      },
    })
  ).json();
  for (const mode of ["light", "dark"]) {
    for (const [index, path] of [
      `/organizations/${org.id}`,
      `/deals/${deal.id}`,
    ].entries()) {
      await page.goto(path);
      if (mode === "dark" && index === 0)
        await page.getByRole("button", { name: "Dark mode" }).click();
      for (const size of viewports) {
        await page.setViewportSize(size);
        await audit(page);
      }
    }
    for (const path of ["/organizations", "/contacts", "/deals"]) {
      await page.goto(path);
      await page.getByRole("button", { name: "Show archived" }).click();
      for (const size of viewports) {
        await page.setViewportSize(size);
        await audit(page);
      }
    }
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    for (const size of viewports) {
      await page.setViewportSize(size);
      await audit(page);
    }
  }
});
