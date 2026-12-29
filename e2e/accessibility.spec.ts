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
  test(`VIS-05 ${title} passes automated accessibility checks at both desktop sizes`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("status")).toHaveCount(0);
    for (const size of viewports) {
      await page.setViewportSize(size);
      await audit(page);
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
});
