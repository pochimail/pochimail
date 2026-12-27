import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { asarFilesUnder } from "./asar.ts";
import { BUNDLED_LIST, type ShippedPackage, shippedPackageOf } from "./record-bundled.ts";
import { releaseOsOf, unpackedDirOf } from "./release-assets.ts";

const installed = /(?:^|\/)node_modules\/(?:@[^/]+\/)?[^/]+\/package\.json$/;

export const packagesInApp = (resourcesDir: string): ShippedPackage[] => {
  const asar = readFileSync(join(resourcesDir, "app.asar"));
  const unpacked = join(resourcesDir, "app.asar.unpacked");
  const packed = asarFilesUnder(asar, "node_modules", unpacked)
    .filter((file) => installed.test(file.path))
    .map((file) => shippedPackageOf(file.bytes.toString("utf8")));
  const bundled = asarFilesUnder(asar, "out", unpacked)
    .filter((file) => file.path.endsWith(`/${BUNDLED_LIST}`))
    .flatMap((file) => JSON.parse(file.bytes.toString("utf8")) as ShippedPackage[]);
  return [...packed, ...bundled];
};

type Manifest = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};
const manifestIn = (dir: string): Manifest =>
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Manifest;

const testOnly = ["@pochimail/testing", "@pochimail/tsconfig"];

// What the app and its workspace packages declare they need at run time: read from the manifests, not from the build.
export const declaredRuntime = (repo: string): string[] => {
  const app = manifestIn(join(repo, "apps", "desktop"));
  const own = Object.keys(app.devDependencies ?? {})
    .filter((name) => name.startsWith("@pochimail/") && !testOnly.includes(name))
    .map((name) => manifestIn(join(repo, "packages", name.slice("@pochimail/".length))));
  const names = [app, ...own].flatMap((manifest) =>
    Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies }),
  );
  return [...new Set(["electron", ...names])].filter(
    (name) => !name.startsWith("@pochimail/") && !name.startsWith("@types/"),
  );
};

// Declared by a package, not yet imported by the app: it has no IMAP accounts.
const NOT_WIRED = ["imapflow"];

export const assertNothingMissing = (
  shipped: readonly ShippedPackage[],
  declared: readonly string[],
): void => {
  const names = new Set(shipped.map((entry) => entry.name));
  const wired = NOT_WIRED.filter((name) => names.has(name));
  if (wired.length > 0) throw new Error(`Shipped, so remove from NOT_WIRED: ${wired.join(", ")}`);
  const missing = declared.filter((name) => !names.has(name) && !NOT_WIRED.includes(name));
  if (missing.length > 0) throw new Error(`The SBOM would miss: ${missing.join(", ")}`);
};

if (import.meta.main) {
  const desktop = join(import.meta.dirname, "..");
  const releaseDir = join(desktop, "release");
  const os = releaseOsOf(process.platform);
  const unpacked = join(releaseDir, unpackedDirOf(os, process.arch));
  const resources =
    os === "mac"
      ? join(unpacked, "Pochimail.app", "Contents", "Resources")
      : join(unpacked, "resources");
  const electron = createRequire(import.meta.url).resolve("electron/package.json");
  const shipped = [...packagesInApp(resources), shippedPackageOf(readFileSync(electron, "utf8"))];
  assertNothingMissing(shipped, declaredRuntime(join(desktop, "..", "..")));
  writeFileSync(join(releaseDir, `shipped-${os}-${process.arch}.json`), JSON.stringify(shipped));
  console.log(`shipped packages: ${shipped.length}`);
}
