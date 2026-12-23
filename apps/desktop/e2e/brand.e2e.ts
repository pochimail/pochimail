import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { expect, test } from "@playwright/test";
import { appRoot } from "./app.ts";
import { skipUnlessBaselineOs } from "./baselines.ts";

const repoRoot = join(appRoot, "..", "..");
const script = join(repoRoot, "packages", "ui", "scripts", "build-brand.ts");

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)));

skipUnlessBaselineOs();

// Guards: a brand file edited by hand or left stale after Pochi changes. The .icns is not compared here: iconutil is macOS only.
test("every committed brand file matches a fresh run of the brand script", () => {
  const fresh = mkdtempSync(join(tmpdir(), "pochimail-brand-"));
  try {
    execFileSync(process.execPath, [script, "--out", fresh], { stdio: "inherit" });
    const files = filesUnder(fresh);
    const stale = files.filter((file) => {
      const committed = join(repoRoot, file);
      return (
        !existsSync(committed) || !readFileSync(committed).equals(readFileSync(join(fresh, file)))
      );
    });
    if (stale.length > 0) cpSync(fresh, test.info().outputPath("brand"), { recursive: true });
    expect(files.length).toBeGreaterThan(0);
    expect(
      stale,
      "run pnpm --filter @pochimail/ui brand on Linux; fresh files are in test-results",
    ).toEqual([]);
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
});
