import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { bundledPackages } from "./record-bundled.ts";
import { assertNothingMissing, declaredRuntime, packagesInApp } from "./shipped-packages.ts";
import { shippedSbom } from "./shipped-sbom.ts";

const dirs: string[] = [];
const tempDir = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-sbom-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const write = (path: string, text: string | Buffer): void => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};
const manifest = (name: string): string =>
  JSON.stringify({ name, version: "1.0.0", license: "MIT" });
const entry = (name: string) => ({ name, version: "1.0.0", license: "MIT" });

const fakeApp = (): string => {
  const resources = tempDir();
  const packed = [manifest("packed"), JSON.stringify([entry("bundled")])];
  const [first = "", second = ""] = packed;
  const header = JSON.stringify({
    files: {
      node_modules: {
        files: {
          packed: { files: { "package.json": { offset: "0", size: first.length } } },
          native: { files: { "package.json": { unpacked: true, size: 1 } } },
        },
      },
      out: {
        files: {
          "bundled-packages.json": { offset: String(first.length), size: second.length },
        },
      },
    },
  });
  const sizes = Buffer.alloc(16);
  sizes.writeUInt32LE(8 + header.length, 4);
  sizes.writeUInt32LE(header.length, 12);
  write(join(resources, "app.asar"), Buffer.concat([sizes, Buffer.from(header + first + second)]));
  write(
    join(resources, "app.asar.unpacked", "node_modules", "native", "package.json"),
    manifest("native"),
  );
  return resources;
};

const component = (name: string) => ({
  purl: `pkg:npm/${name}@1.0.0`,
  "bom-ref": `pkg:npm/${name}@1.0.0`,
});
const lockfileBom = {
  metadata: { component: component("app") },
  components: [component("packed"), component("%40scope/native"), component("build-tool")],
  dependencies: [
    { ref: "pkg:npm/app@1.0.0", dependsOn: ["pkg:npm/packed@1.0.0", "pkg:npm/build-tool@1.0.0"] },
    { ref: "pkg:npm/build-tool@1.0.0" },
  ],
};

describe("release SBOM", () => {
  // Guards: a native package (outside the archive) or a library bundled into the app's code missing from the SBOM.
  it("lists packed, unpacked and bundled packages of a packaged app", () => {
    const names = packagesInApp(fakeApp()).map((item) => item.name);
    expect(names.sort()).toEqual(["bundled", "native", "packed"]);
  });

  // Guards: a library that reaches the app only through bundled JS or a CSS import going unrecorded.
  it("records the packages of bundled modules and CSS imports", () => {
    const root = tempDir();
    for (const name of ["js-lib", "css-lib"])
      write(join(root, "node_modules", name, "package.json"), manifest(name));
    write(join(root, "src", "app.css"), '@import "./theme.css";');
    write(join(root, "src", "theme.css"), '@import "css-lib";');
    const ids = [join(root, "node_modules", "js-lib", "index.js"), join(root, "src", "app.css")];
    expect(bundledPackages(ids).map((item) => item.name)).toEqual(["js-lib", "css-lib"]);
  });

  // Guards: a shipped dependency dropping out of the SBOM without the release failing.
  it("fails when a declared runtime dependency is not listed", () => {
    const declared = declaredRuntime(join(import.meta.dirname, "..", "..", ".."));
    expect(declared).toEqual(expect.arrayContaining(["electron", "react", "zod"]));
    expect(declared).not.toContain("vitest");
    const shipped = declared.filter((name) => name !== "react" && name !== "imapflow").map(entry);
    expect(() => assertNothingMissing(shipped, declared)).toThrow(/react/);
  });

  // Guards: the not-wired exception hiding imapflow from the check after the app starts shipping it.
  it("allows imapflow to be absent only while the app does not ship it", () => {
    const declared = ["zod", "imapflow"];
    expect(() => assertNothingMissing([entry("zod")], declared)).not.toThrow();
    expect(() => assertNothingMissing(declared.map(entry), declared)).toThrow(
      /NOT_WIRED: imapflow/,
    );
  });

  // Guards: build tools in the published SBOM, or a shipped package losing its purl, licence or place in it.
  it("keeps only shipped packages of the lockfile SBOM, with their licences", () => {
    const shipped = [entry("packed"), entry("@scope/native")];
    const bom = shippedSbom(lockfileBom, shipped);
    expect(bom.components).toEqual(
      ["packed", "%40scope/native"].map((name) => ({
        ...component(name),
        licenses: [{ expression: "MIT" }],
      })),
    );
    expect(bom.dependencies).toEqual([
      { ref: "pkg:npm/app@1.0.0", dependsOn: ["pkg:npm/packed@1.0.0"] },
    ]);
    expect(() => shippedSbom(lockfileBom, [...shipped, entry("unlisted")])).toThrow(/unlisted/);
  });

  // Guards: the publish job, which installs nothing, failing on a package import or publishing without one build.
  it("merges the four build lists with nothing installed", () => {
    const scripts = tempDir();
    cpSync(import.meta.dirname, scripts, { recursive: true });
    const lists = tempDir();
    write(join(lists, "lockfile.json"), JSON.stringify(lockfileBom));
    const merge = () =>
      execFileSync(process.execPath, [
        join(scripts, "shipped-sbom.ts"),
        join(lists, "lockfile.json"),
        lists,
        join(lists, "sbom.json"),
      ]);
    write(join(lists, "shipped-mac-arm64.json"), JSON.stringify([entry("packed")]));
    write(join(lists, "shipped-mac-x64.json"), JSON.stringify([entry("packed")]));
    write(join(lists, "shipped-linux-x64.json"), JSON.stringify([entry("packed")]));
    expect(merge).toThrow(/Expected 4/);
    write(join(lists, "shipped-windows-x64.json"), JSON.stringify([entry("packed")]));
    expect(merge().toString()).toContain("1 components");
  });
});
