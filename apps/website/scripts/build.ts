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
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { BASE_PATH, PAGES, pageFile, USER_LOCALES } from "../src/site.ts";

const WEBSITE = join(import.meta.dirname, "..");
/* The installers a release carries are listed once, where they are built. */
const RELEASE_ASSETS = join(WEBSITE, "..", "desktop", "packaging", "release-assets.ts");

const installerNames = (): string[] => {
  const names = readFileSync(RELEASE_ASSETS, "utf8").match(
    /Pochimail-[\w-]+\.(?:dmg|exe|AppImage|deb|rpm)/g,
  );
  if (names === null) throw new Error("no installer name found in release-assets.ts");
  return names;
};

const pruneAssets = (outDir: string): void => {
  const pages = PAGES.flatMap((page) =>
    USER_LOCALES.map((locale) => join(outDir, pageFile(locale, page))),
  );
  const css = readdirSync(join(outDir, "assets"))
    .filter((file) => file.endsWith(".css"))
    .map((file) => join(outDir, "assets", file));
  const used = [...pages, ...css].map((file) => readFileSync(file, "utf8")).join("\n");
  for (const file of readdirSync(join(outDir, "assets")))
    if (!used.includes(file)) rmSync(join(outDir, "assets", file));
};

type Manifest = Record<string, { file: string }>;

export const buildSite = async (outDir: string, released?: boolean): Promise<void> => {
  const config = JSON.parse(readFileSync(join(WEBSITE, "site.config.json"), "utf8")) as {
    contactEmail: string;
    lastUpdated: string;
    released: boolean;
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
      modulePreload: false,
      rollupOptions: {
        input: [join(WEBSITE, "src", "styles.css"), join(WEBSITE, "src", "tour.ts")],
      },
    },
  });
  const built = JSON.parse(
    readFileSync(join(outDir, ".vite", "manifest.json"), "utf8"),
  ) as Manifest;
  const hrefOf = (source: string): string => {
    const file = built[source]?.file;
    if (file === undefined) throw new Error(`the build produced nothing for ${source}`);
    return `${BASE_PATH}${file}`;
  };
  const cssHref = hrefOf("src/styles.css");
  const scriptHref = hrefOf("src/tour.ts");
  rmSync(join(outDir, ".vite"), { recursive: true });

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
  const { renderFavicon, renderPage } = (await import(
    pathToFileURL(join(SSR_DIR, "render.js")).href
  )) as typeof import("../src/render.tsx");

  const installers = installerNames();
  for (const locale of USER_LOCALES)
    for (const page of PAGES) {
      const file = join(outDir, pageFile(locale, page));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(
        file,
        renderPage({
          locale,
          page,
          cssHref,
          scriptHref,
          repositoryUrl,
          installers,
          contactEmail: config.contactEmail,
          lastUpdated: config.lastUpdated,
          released: released ?? config.released,
        }),
      );
    }
  writeFileSync(join(outDir, "favicon.svg"), renderFavicon());
  rmSync(SSR_DIR, { recursive: true, force: true });
  pruneAssets(outDir);
};

if (import.meta.main) {
  const outDir = join(WEBSITE, "dist");
  await buildSite(outDir);
  process.stdout.write(`website built in ${outDir}\n`);
}
