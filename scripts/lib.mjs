import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ports = {
  backend: Number(process.env.BACKEND_PORT) || 8780,
  frontend: Number(process.env.FRONTEND_PORT) || 5180,
};

const windows = process.platform === "win32";

// The backend's Python package lives in backend/, so put it on the module path.
export const env = {
  ...process.env,
  PYTHONPATH: [path.join(root, "backend"), process.env.PYTHONPATH]
    .filter(Boolean)
    .join(path.delimiter),
  BACKEND_PORT: String(ports.backend),
  FRONTEND_PORT: String(ports.frontend),
};

/** Start a command in the repo root, with its output shown. */
export function start(command, args, options = {}) {
  return spawn(command, args, {
    cwd: root,
    env,
    stdio: "inherit",
    // npm is a .cmd file on Windows, which only a shell can start.
    shell: windows && command === "npm",
    ...options,
  });
}

/** Run a command to the end. Resolves with its exit code. */
export function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = start(command, args, options);
    child.on("error", (error) => {
      console.error(`Could not run ${command}: ${error.message}`);
      resolve(1);
    });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

/** Run a uv command with the module path set. */
export function uv(args, options) {
  return run("uv", args, options);
}
