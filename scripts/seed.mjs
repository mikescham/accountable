import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const uv = process.platform === "win32" ? "uv.exe" : "uv";
const env = {
  ...process.env,
  UV_CACHE_DIR:
    process.env.UV_CACHE_DIR || join(tmpdir(), "accountable-uv-cache"),
};
const child = spawn(uv, ["run", "--no-sync", "python", "-m", "backend.seed"], {
  stdio: "inherit",
  env,
});
child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
