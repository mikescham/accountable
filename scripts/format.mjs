import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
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

async function main() {
  const uv = process.platform === "win32" ? "uv.exe" : "uv";
  const env = {
    ...process.env,
    UV_CACHE_DIR:
      process.env.UV_CACHE_DIR || `${process.env.TMPDIR || tmpdir()}/accountable-uv-cache`,
  };
  const prettier = await run(
    process.execPath,
    ["node_modules/prettier/bin/prettier.cjs", "--write", "frontend"],
    env,
  );
  if (prettier !== 0) return prettier;
  return run(uv, ["run", "ruff", "format", "backend"], env);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = await main();
