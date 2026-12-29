import { expect, test } from "@playwright/test";

import { execFileSync, spawn, ChildProcess } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-12T12:00:00Z"));
});

// This owns a second app instance on distinct ports and a disposable database.
test("MIG-02 real browser startup upgrades and preserves older data across restart", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const dir = mkdtempSync(join(tmpdir(), "accountable-upgrade-e2e-"));
  const database = join(dir, "old.sqlite3");
  const env = {
    ...process.env,
    ACCOUNTABLE_DATABASE_PATH: database,
    ACCOUNTABLE_TEST_MODE: "1",
    ACCOUNTABLE_TEST_BYPASS_VITE_LOCK: "1",
    ACCOUNTABLE_TEST_NOW: "2026-06-12T12:00:00Z",
    TZ: "UTC",
    FRONTEND_PORT: "15176",
    BACKEND_PORT: "18100",
  };
  const uv = process.platform === "win32" ? "uv.exe" : "uv";
  let proc: ChildProcess | undefined;
  let logs = "";
  async function stop() {
    if (!proc || proc.exitCode !== null) return;
    const p = proc;
    if (process.platform === "win32" && p.pid)
      execFileSync("taskkill", ["/pid", String(p.pid), "/t", "/f"], {
        stdio: "ignore",
      });
    else p.kill("SIGTERM");
    for (
      let i = 0;
      i < 100 && p.exitCode === null && p.signalCode === null;
      i++
    )
      await delay(50);
    if (p.exitCode === null && p.signalCode === null) {
      p.kill("SIGKILL");
      throw new Error("App did not stop cleanly");
    }
    proc = undefined;
  }
  async function start() {
    proc = spawn(process.execPath, ["scripts/dev.mjs"], { env, stdio: "pipe" });
    proc.stdout?.on("data", (chunk) => {
      logs += chunk.toString();
    });
    proc.stderr?.on("data", (chunk) => {
      logs += chunk.toString();
    });
    for (let i = 0; i < 200; i++) {
      if (proc.exitCode !== null)
        throw new Error(
          `App exited before readiness: ${proc.exitCode} ${logs}`,
        );
      try {
        if ((await fetch("http://127.0.0.1:15176/api/health")).ok) return;
      } catch {
        /* waiting for startup */
      }
      await delay(100);
    }
    throw new Error("App did not become ready");
  }
  try {
    execFileSync(
      uv,
      ["run", "--no-sync", "python", "-m", "e2e.fixtures.create_v1", database],
      { env, stdio: "pipe" },
    );
    await start();
    await page.goto("http://127.0.0.1:15176/deals");
    await expect(
      page.getByRole("link", { name: "Upgrade preserved deal" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Upgrade preserved deal" }).click();
    await expect(
      page.getByRole("heading", { name: "Upgrade preserved deal" }),
    ).toBeVisible();
    await expect(
      page.getByText("Upgrade preserved organization"),
    ).toBeVisible();
    await expect(page.getByText("Archived", { exact: true })).toBeVisible();
    await expect(page.getByText("Moved from New to Proposal")).toBeVisible();
    await expect(page.getByText("Note: Upgrade completed task")).toBeVisible();
    await expect(page.getByText(/Follow-up: 2026-06-12 · Done/)).toBeVisible();
    const before = await (
      await page.request.get("http://127.0.0.1:15176/api/pipeline")
    ).json();
    const ordered = before.columns.find(
      (column: { stage: string }) => column.stage === "proposal",
    ).deals;
    expect(ordered.map((item: { name: string }) => item.name)).toEqual([
      "Upgrade ordered deal",
      "Upgrade preserved deal",
    ]);
    expect(ordered[0].probability).toBe(37);
    const backups = readdirSync(join(dir, ".accountable-backups")).filter(
      (name) => name.endsWith(".json"),
    );
    expect(backups).toHaveLength(1);
    await page.goto("about:blank");
    await stop();
    await start();
    await page.goto("http://127.0.0.1:15176/deals");
    await expect(
      page.getByRole("link", { name: "Upgrade preserved deal" }),
    ).toBeVisible();
    const after = await (
      await page.request.get("http://127.0.0.1:15176/api/pipeline")
    ).json();
    expect(after).toEqual(before);
    expect(
      readdirSync(join(dir, ".accountable-backups")).filter((name) =>
        name.endsWith(".json"),
      ),
    ).toHaveLength(1);
    await page.goto("about:blank");
    await stop();
    execFileSync(process.execPath, ["scripts/seed.mjs"], {
      env,
      stdio: "pipe",
    });
    await start();
    await page.goto("http://127.0.0.1:15176/deals");
    await expect(
      page.getByRole("link", { name: "Upgrade preserved deal" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Northstar Analytics project" }),
    ).toBeVisible();
    await page.goto("about:blank");
    await stop();
    writeFileSync(database + ".migration-failed.json", "{}");
    logs = "";
    proc = spawn(process.execPath, ["scripts/dev.mjs"], { env, stdio: "pipe" });
    proc.stdout?.on("data", (chunk) => {
      logs += chunk.toString();
    });
    proc.stderr?.on("data", (chunk) => {
      logs += chunk.toString();
    });
    for (let i = 0; i < 200 && proc.exitCode === null; i++) await delay(100);
    expect(proc.exitCode).not.toBeNull();
    expect(proc.exitCode).not.toBe(0);
    expect(logs).toContain("Previous migration is incomplete");
    await expect(fetch("http://127.0.0.1:18100/api/health")).rejects.toThrow();
  } finally {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  }
});
