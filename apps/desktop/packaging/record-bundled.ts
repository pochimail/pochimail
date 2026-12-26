import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";
import { z } from "zod";

export const BUNDLED_LIST = "bundled-packages.json";

const manifest = z.object({
  name: z.string(),
  version: z.string(),
  license: z.string().optional(),
});
export type ShippedPackage = z.infer<typeof manifest>;

export const shippedPackageOf = (json: string): ShippedPackage => manifest.parse(JSON.parse(json));

const packageRoot = /^.*\/node_modules\/(?:@[^/]+\/)?[^/]+/;
const cssImport = /@import\s+(?:url\()?["']([^"']+)["']/g;

const installedRoot = (name: string, from: string): string => {
  const root = join(from, "node_modules", name);
  if (existsSync(join(root, "package.json"))) return root;
  if (dirname(from) === from) throw new Error(`Cannot find the CSS import ${name}`);
  return installedRoot(name, dirname(from));
};

// The bundler inlines CSS imports without listing them as modules, so they are read from the source.
const cssRoots = (file: string): string[] =>
  [...readFileSync(file, "utf8").matchAll(cssImport)].flatMap(([, target = ""]) => {
    if (target.startsWith(".")) return cssRoots(resolve(dirname(file), target));
    const name = target
      .split("/")
      .slice(0, target.startsWith("@") ? 2 : 1)
      .join("/");
    return [installedRoot(name, dirname(file))];
  });

export const bundledPackages = (moduleIds: readonly string[]): ShippedPackage[] => {
  const roots = moduleIds.flatMap((id) => {
    const file = id.replace("\0", "").split("?")[0] ?? "";
    const root = packageRoot.exec(file.replaceAll("\\", "/"))?.[0];
    const own = root === undefined ? [] : [root];
    return file.endsWith(".css") && existsSync(file) ? [...own, ...cssRoots(file)] : own;
  });
  return [...new Set(roots)].map((root) =>
    shippedPackageOf(readFileSync(join(root, "package.json"), "utf8")),
  );
};

export const recordBundled = (): Plugin => ({
  name: "pochimail:record-bundled",
  generateBundle(_, bundle) {
    const rendered = Object.values(bundle).flatMap((file) =>
      file.type === "chunk" ? file.moduleIds : [],
    );
    // A re-export package leaves no code of its own in a chunk, so what our sources import counts too.
    const imported = rendered
      .filter((id) => !id.includes("node_modules"))
      .flatMap((id) => this.getModuleInfo(id)?.importedIds ?? []);
    this.emitFile({
      type: "asset",
      fileName: BUNDLED_LIST,
      source: JSON.stringify(bundledPackages([...rendered, ...imported])),
    });
  },
});
