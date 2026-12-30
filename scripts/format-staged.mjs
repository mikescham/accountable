import { spawn } from "node:child_process";

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    child.on("error", (error) => {
      console.error(`Could not run ${command}:`, error);
      resolve(1);
    });
    child.on("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
}

const paths = process.argv.slice(2);
const prettierFiles = paths.filter((path) =>
  /\.(?:[cm]?[jt]sx?|json|css|md|html|ya?ml)$/.test(path),
);
const pythonFiles = paths.filter((path) => path.endsWith(".py"));

if (prettierFiles.length) {
  const result = await run(process.execPath, [
    "node_modules/prettier/bin/prettier.cjs",
    "--write",
    ...prettierFiles,
  ]);
  if (result !== 0) process.exit(result);
}

if (pythonFiles.length) {
  const uv = process.platform === "win32" ? "uv.exe" : "uv";
  process.exitCode = await run(uv, ["run", "ruff", "format", ...pythonFiles]);
}
