import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { shippedMigrationProblems } from "./shipped-migrations.ts";

// Run from the repo root: `pnpm quality`. The manifest grows at release time (packages/db/README.md "Released schemas").
const DIR = join(process.cwd(), "packages/db/src/migrations");
const shipped = JSON.parse(
  readFileSync(join(process.cwd(), "packages/ci/shipped-migrations.json"), "utf8"),
) as Record<string, string>;
const files = Object.fromEntries(
  readdirSync(DIR)
    .filter((name) => name.endsWith(".sql"))
    .map((name) => [name, readFileSync(join(DIR, name), "utf8")]),
);

const problems = shippedMigrationProblems(shipped, files);
for (const problem of problems) console.error(`FAIL ${problem}`);
if (problems.length > 0) process.exit(1);
console.log(`migrations: ok (${Object.keys(shipped).length} shipped files unchanged)`);
