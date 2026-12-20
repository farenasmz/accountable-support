// Resets the database to the sample data, after asking. Pass --yes to skip the question.
import { createInterface } from "node:readline/promises";
import { uv } from "./lib.mjs";

if (!process.argv.includes("--yes")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    "This replaces every ticket, article and rating with the sample data. Continue? (y/N) ",
  );
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) {
    console.log("Nothing changed.");
    process.exit(0);
  }
}
process.exit(await uv(["run", "python", "-m", "support.seed"]));
