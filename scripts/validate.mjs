// Checks every guide in guides/. Runs before each build.
import { readFileSync, readdirSync } from "node:fs";
import { problems } from "../lib/guide-rules.mjs";

const dir = new URL("../guides/", import.meta.url);
let failed = false;
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const guide = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
  const found = problems(guide);
  if (guide.slug !== file.slice(0, -5)) found.push(`slug is "${guide.slug}", which doesn't match the file name`);
  console.log(found.length ? `FAIL ${file}\n  ${found.join("\n  ")}` : `ok   ${file}`);
  failed ||= found.length > 0;
}
process.exit(failed ? 1 : 0);
