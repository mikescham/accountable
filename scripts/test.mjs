import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      env,
      shell: process.platform === "win32",
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
}
export async function runSuites(suites, execute) {
  let failed = false;
  for (const suite of suites) {
    try {
      if ((await execute(...suite)) !== 0) failed = true;
    } catch (error) {
      console.error(`Could not run ${suite[0]}:`, error);
      failed = true;
    }
  }
  return failed ? 1 : 0;
}

async function main() {
  const quick = process.argv.includes("--quick");
  const directory = await mkdtemp(join(tmpdir(), "accountable-test-"));
  const env = {
    ...process.env,
    ACCOUNTABLE_DATABASE_PATH: join(directory, "test.sqlite3"),
    ACCOUNTABLE_TEST_MODE: "1",
    ACCOUNTABLE_TEST_NOW: "2026-06-12T12:00:00Z",
    TZ: "UTC",
    UV_CACHE_DIR:
      process.env.UV_CACHE_DIR || join(tmpdir(), "accountable-uv-cache"),
  };
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const uv = process.platform === "win32" ? "uv.exe" : "uv";
  try {
    process.exitCode = await runSuites(
      [
        [process.execPath, ["--test", "scripts/test-runner.test.mjs"]],
        [
          npm,
          ["run", "test", "--workspace", "frontend", "--", "--coverage"],
        ],
        [
          uv,
          [
            "run",
            "--no-sync",
            "pytest",
            "--cov=backend",
            "--cov-report=term-missing",
            "--cov-fail-under=80",
          ],
        ],
        ...(!quick ? [[npm, ["exec", "playwright", "test"]]] : []),
      ],
      (command, args) => run(command, args, env),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
