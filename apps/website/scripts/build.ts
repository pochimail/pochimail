import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { BASE_PATH, PAGES, pageDir, USER_LOCALES } from "../src/site.ts";

const WEBSITE = join(import.meta.dirname, "..");

/** The ui components import every mascot pose; only the ones a page or the stylesheet refers to ship. */
const pruneAssets = (outDir: string): void => {
  const pages = PAGES.flatMap((page) =>
    USER_LOCALES.map((locale) => join(outDir, pageDir(locale, page), "index.html")),
  );
  const css = readdirSync(join(outDir, "assets"))
    .filter((file) => file.endsWith(".css"))
    .map((file) => join(outDir, "assets", file));
  const used = [...pages, ...css].map((file) => readFileSync(file, "utf8")).join("\n");
  for (const file of readdirSync(join(outDir, "assets")))
    if (!used.includes(file)) rmSync(join(outDir, "assets", file));
};

type Manifest = Record<string, { file: string }>;

/** Vite bundles the stylesheet (tokens, fonts, utilities) and the mascot; React renders every page of every language to a static file. */
export const buildSite = async (outDir: string): Promise<void> => {
  const config = JSON.parse(readFileSync(join(WEBSITE, "site.config.json"), "utf8")) as {
    contactEmail: string;
    lastUpdated: string;
  };
  const manifest = JSON.parse(readFileSync(join(WEBSITE, "..", "..", "package.json"), "utf8")) as {
    repository: { url: string };
  };
  const repositoryUrl = manifest.repository.url.replace(/^git\+/, "").replace(/\.git$/, "");

  rmSync(outDir, { recursive: true, force: true });
  await build({
    root: WEBSITE,
    logLevel: "error",
    build: {
      outDir,
      emptyOutDir: true,
      manifest: true,
      rollupOptions: { input: join(WEBSITE, "src", "styles.css") },
    },
  });
  const cssFile = (
    JSON.parse(readFileSync(join(outDir, ".vite", "manifest.json"), "utf8")) as Manifest
  )["src/styles.css"]?.file;
  if (cssFile === undefined) throw new Error("the build produced no stylesheet");
  rmSync(join(outDir, ".vite"), { recursive: true });
  for (const file of readdirSync(join(outDir, "assets")))
    if (file.endsWith(".js")) rmSync(join(outDir, "assets", file));

  // Unique per run: `pnpm build` and `pnpm test` may build at the same time.
  const SSR_DIR = mkdtempSync(join(WEBSITE, "node_modules", ".ssr-"));
  await build({
    root: WEBSITE,
    logLevel: "error",
    build: {
      ssr: join(WEBSITE, "src", "render.tsx"),
      outDir: SSR_DIR,
      emptyOutDir: true,
      ssrEmitAssets: true,
    },
  });
  if (existsSync(join(SSR_DIR, "assets")))
    cpSync(join(SSR_DIR, "assets"), join(outDir, "assets"), { recursive: true });
  const { renderPage } = (await import(
    pathToFileURL(join(SSR_DIR, "render.js")).href
  )) as typeof import("../src/render.tsx");

  for (const locale of USER_LOCALES)
    for (const page of PAGES) {
      const dir = join(outDir, pageDir(locale, page));
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(dir, "index.html"),
        renderPage({ locale, page, cssHref: `${BASE_PATH}${cssFile}`, repositoryUrl, ...config }),
      );
    }
  rmSync(SSR_DIR, { recursive: true, force: true });
  pruneAssets(outDir);
};

if (import.meta.main) {
  const outDir = join(WEBSITE, "dist");
  await buildSite(outDir);
  process.stdout.write(`website built in ${outDir}\n`);
}
