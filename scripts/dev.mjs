// Starts the backend and the frontend together, installing whatever is missing first.
import { existsSync } from "node:fs";
import path from "node:path";
import { ports, root, run, start, uv } from "./lib.mjs";

if (!existsSync(path.join(root, ".venv"))) {
  console.log("First run: installing the backend's packages...");
  if ((await uv(["sync"])) !== 0) {
    console.error("Could not install the backend's packages. Is uv installed? See README.md.");
    process.exit(1);
  }
}
if (!existsSync(path.join(root, "node_modules", "vite"))) {
  console.log("First run: installing the frontend's packages...");
  if ((await run("npm", ["install"])) !== 0) process.exit(1);
}

const children = [
  start("uv", [
    "run", "uvicorn", "support.main:get_app", "--factory",
    "--port", String(ports.backend), "--reload", "--reload-dir", "backend",
  ]),
  start("npm", ["run", "dev", "-w", "frontend", "--", "--port", String(ports.frontend), "--strictPort"]),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  setTimeout(() => process.exit(code), 500);
}
for (const child of children) {
  child.on("exit", (code) => {
    if (!stopping) console.error("A process stopped, shutting down.");
    stop(code ?? 1);
  });
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

console.log(`\nAccountable Support is starting. Open http://localhost:${ports.frontend}\n`);
