import { rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// The tests start the app themselves, on ports and with a database of their own,
// so they never touch the app you run with `npm run dev`.
const backendPort = 8790;
const frontendPort = 5190;
const database = path.join(os.tmpdir(), "accountable-support-e2e.db");

// Workers load this file too; only the main process starts from a clean database.
if (!process.env.TEST_WORKER_INDEX) {
  for (const suffix of ["", "-wal", "-shm"]) rmSync(database + suffix, { force: true });
}

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    channel: "chrome",
    trace: "off",
  },
  webServer: {
    command: "node scripts/dev.mjs",
    url: `http://localhost:${frontendPort}`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      BACKEND_PORT: String(backendPort),
      FRONTEND_PORT: String(frontendPort),
      SUPPORT_DB: database,
    },
  },
});
