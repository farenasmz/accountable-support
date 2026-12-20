// Runs every test: type checks, unit tests, then the end-to-end tests.
import { run } from "./lib.mjs";

for (const [command, args] of [
  ["npm", ["run", "check:quick"]],
  ["npm", ["run", "test:e2e"]],
]) {
  const code = await run(command, args);
  if (code !== 0) process.exit(code);
}
