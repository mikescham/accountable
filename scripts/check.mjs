import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

function run(command, args, env) {
  return new Promise((resolve) => {
    console.log(`\n> ${command} ${args.join(" ")}`);
    const child = spawn(command, args, {
      stdio: "inherit",
      env,
      shell: process.platform === "win32",
    });
    child.on("error", (error) => {
      console.error(`Could not run ${command}:`, error);
      resolve(1);
    });
    child.on("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
}

async function main() {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const uv = process.platform === "win32" ? "uv.exe" : "uv";
  const gitleaks = process.platform === "win32" ? "gitleaks.exe" : "gitleaks";
  const env = {
    ...process.env,
    UV_CACHE_DIR:
      process.env.UV_CACHE_DIR || `${process.env.TMPDIR || tmpdir()}/accountable-uv-cache`,
  };
  const quick = process.argv.includes("--quick");
  const checks = [
    [process.execPath, ["node_modules/prettier/bin/prettier.cjs", "--check", "frontend"]],
    [process.execPath, ["node_modules/eslint/bin/eslint.js", "frontend"]],
    [uv, ["run", "ruff", "format", "--check", "backend"]],
    [uv, ["run", "ruff", "check", "backend"]],
    [process.execPath, ["node_modules/typescript/bin/tsc", "-p", "frontend/tsconfig.json", "--noEmit"]],
    [uv, ["run", "ty", "check", "backend"]],
    [gitleaks, ["dir", ".", "--config", ".gitleaks.toml"]],
    [process.execPath, ["scripts/test.mjs", ...(quick ? ["--quick"] : [])]],
  ];

  let failed = false;
  for (const [command, args] of checks) {
    if ((await run(command, args, env)) !== 0) failed = true;
  }
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
