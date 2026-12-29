import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const uv = process.platform === "win32" ? "uv.exe" : "uv";
const env = {
  ...process.env,
  UV_CACHE_DIR:
    process.env.UV_CACHE_DIR || join(tmpdir(), "accountable-uv-cache"),
};
const children = [];
let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.pid && process.platform === "win32")
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
        stdio: "ignore",
      });
    else child.kill("SIGTERM");
  }
  process.exitCode = code;
}
function start(command, args, options = {}) {
  const child = spawn(command, args, { stdio: "inherit", env, ...options });
  children.push(child);
  child.on("error", (error) => {
    console.error(error);
    shutdown(1);
  });
  child.on("exit", (code) => {
    if (!stopping) shutdown(code || 1);
  });
  return child;
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
start(uv, [
  "run",
  "--no-sync",
  "uvicorn",
  "backend.app:app",
  "--host",
  "127.0.0.1",
  "--port",
  process.env.BACKEND_PORT || "8000",
]);
let ready = false;
for (let attempt = 0; attempt < 300 && !stopping; attempt++) {
  try {
    const response = await fetch(
      `http://127.0.0.1:${process.env.BACKEND_PORT || "8000"}/api/health`,
      { signal: AbortSignal.timeout(1000) },
    );
    if (response.ok) {
      ready = true;
      break;
    }
  } catch {
    /* Backend is still starting. */
  }
  await delay(200);
}
if (ready && !stopping) {
  const args = ["run", "dev", "--workspace", "frontend"];
  if (
    process.env.ACCOUNTABLE_TEST_MODE === "1" &&
    process.env.ACCOUNTABLE_TEST_BYPASS_VITE_LOCK === "1"
  )
    args.push("--", "--bypass-lock");
  start(npm, args, { shell: process.platform === "win32" });
} else if (!stopping) {
  console.error("Backend did not become ready.");
  shutdown(1);
}
