import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

if (
  process.env.ACCOUNTABLE_TEST_MODE !== "1" ||
  !process.env.ACCOUNTABLE_DATABASE_PATH
) {
  throw new Error(
    "Run browser tests with npm test so they use a disposable database.",
  );
}

const browserPath =
  process.env.CHROMIUM_PATH ||
  ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  reporter: process.env.CI ? [["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:15173",
    timezoneId: "UTC",
    viewport: {
      width: Number(process.env.ACCOUNTABLE_TEST_WIDTH || 1280),
      height: Number(process.env.ACCOUNTABLE_TEST_HEIGHT || 800),
    },
    launchOptions: browserPath
      ? { executablePath: browserPath }
      : { channel: "chrome" },
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:15173/api/health",
    reuseExistingServer: false,
    timeout: 60_000,
    env: { FRONTEND_PORT: "15173", BACKEND_PORT: "18000", TZ: "UTC" },
  },
});
