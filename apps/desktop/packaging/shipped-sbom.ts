import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ShippedPackage } from "./record-bundled.ts";

type Component = { purl: string; "bom-ref": string };
type Bom = {
  metadata: Record<string, unknown>;
  components: Component[];
  dependencies?: { ref: string; dependsOn?: string[] }[];
};

const idOf = (component: Component): string =>
  decodeURIComponent(component.purl.slice("pkg:npm/".length));

// Keeps pnpm's lockfile entries (purl, hashes) for what the apps contain, and adds the licences pnpm cannot read without an install.
export const shippedSbom = (bom: Bom, shipped: readonly ShippedPackage[]): Bom => {
  const licences = new Map(
    shipped.map((entry) => [`${entry.name}@${entry.version}`, entry.license]),
  );
  const components = bom.components
    .filter((component) => licences.has(idOf(component)))
    .map((component) => {
      const licence = licences.get(idOf(component));
      return licence === undefined
        ? component
        : { ...component, licenses: [{ expression: licence }] };
    });
  const found = new Set(components.map(idOf));
  const unknown = [...licences.keys()].filter((id) => !found.has(id));
  if (unknown.length > 0) throw new Error(`Not in the lockfile SBOM: ${unknown.join(", ")}`);
  const listed = new Set(components.map((component) => component["bom-ref"]));
  const root = (bom.metadata.component as Component)["bom-ref"];
  const kept = (ref: string): boolean => ref === root || listed.has(ref);
  return {
    ...bom,
    metadata: { ...bom.metadata, lifecycles: [{ phase: "post-build" }] },
    components,
    dependencies: (bom.dependencies ?? [])
      .filter((entry) => kept(entry.ref))
      .map((entry) => ({ ...entry, dependsOn: (entry.dependsOn ?? []).filter(kept) })),
  };
};

if (import.meta.main) {
  const [lockfileBom, dir, out] = process.argv.slice(2);
  if (lockfileBom === undefined || dir === undefined || out === undefined)
    throw new Error("Usage: shipped-sbom.ts <pnpm-sbom> <shipped-lists-dir> <out>");
  const lists = readdirSync(dir).filter((name) => /^shipped-\w+-\w+\.json$/.test(name));
  if (lists.length !== 4) throw new Error(`Expected 4 shipped lists, found: ${lists.join(", ")}`);
  const shipped = lists.flatMap(
    (name) => JSON.parse(readFileSync(join(dir, name), "utf8")) as ShippedPackage[],
  );
  const bom = shippedSbom(JSON.parse(readFileSync(lockfileBom, "utf8")) as Bom, shipped);
  writeFileSync(out, `${JSON.stringify(bom, null, 2)}\n`);
  console.log(`SBOM: ${bom.components.length} components`);
}
