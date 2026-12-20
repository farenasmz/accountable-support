// `node scripts/uv.mjs run pytest -q` runs uv with the backend on the Python path.
import { uv } from "./lib.mjs";

process.exit(await uv(process.argv.slice(2)));
