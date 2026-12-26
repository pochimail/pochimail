import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pageFile, pagePath, USER_LOCALES } from "../src/site.ts";

const WEBSITE = join(import.meta.dirname, "..");
const SITE = "https://pochimail.github.io";

/* No referrer: the site would take a visit from the same origin as one from its own pages, and keep English. */
const redirectTo = (url: string): string =>
  `<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0; url=${url}"><link rel="canonical" href="${url}"><title>Pochimail</title><a href="${url}">${url}</a>`;

/* What stays at the old /pochimail/ address now that the site is served from the root. */
export const buildRedirects = (outDir: string): void => {
  rmSync(outDir, { recursive: true, force: true });
  cpSync(join(WEBSITE, "public"), outDir, { recursive: true });
  for (const locale of USER_LOCALES)
    for (const page of ["home", "privacy"] as const) {
      const file = join(outDir, pageFile(locale, page));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, redirectTo(`${SITE}${pagePath(locale, page)}`));
    }
  writeFileSync(join(outDir, "404.html"), redirectTo(`${SITE}${pagePath("en", "home")}`));
};

if (import.meta.main) {
  const outDir = join(WEBSITE, "dist");
  buildRedirects(outDir);
  process.stdout.write(`redirects written in ${outDir}\n`);
}
