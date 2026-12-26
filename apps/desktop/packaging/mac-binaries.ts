import { closeSync, openSync, readdirSync, readSync } from "node:fs";
import { join, relative, sep } from "node:path";

const CPU: Record<number, string> = { 16777223: "x64", 16777228: "arm64" };
const THIN_64 = 0xfeedfacf;
const FAT = 0xcafebabe;
const FAT_ENTRY_BYTES = 20;

const archsOf = (path: string): string[] => {
  const head = Buffer.alloc(4096);
  const file = openSync(path, "r");
  const length = readSync(file, head, 0, head.length, 0);
  closeSync(file);
  if (length < 8) return [];
  const nameOf = (cpu: number): string => CPU[cpu] ?? `cpu ${cpu}`;
  if (head.readUInt32LE(0) === THIN_64) return [nameOf(head.readUInt32LE(4))];
  if (head.readUInt32BE(0) !== FAT) return [];
  return Array.from({ length: head.readUInt32BE(4) }, (_, i) =>
    nameOf(head.readUInt32BE(8 + i * FAT_ENTRY_BYTES)),
  );
};

const unpacked = "Contents/Resources/app.asar.unpacked/node_modules";
const nativePackages = (arch: string): string[] => [
  `@node-llama-cpp/mac-${arch === "arm64" ? "arm64-metal" : arch}/.*llama-addon\\.node`,
  `better-sqlite3-multiple-ciphers/prebuilds/darwin-${arch}\\.node`,
  `@img/sharp-darwin-${arch}/.*\\.node`,
  `@img/sharp-libvips-darwin-${arch}/.*\\.dylib`,
  `@reflink/reflink-darwin-${arch}/.*\\.node`,
];

// Every Mach-O file of the app must be built for its processor alone, and the native ones must be there.
export const checkMacBinaries = (app: string, arch: string): string[] => {
  const binaries = readdirSync(app, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    // The patterns below use "/", and this check's tests run on Windows too.
    .map((path) => ({ path: relative(app, path).split(sep).join("/"), archs: archsOf(path) }))
    .filter(({ archs }) => archs.length > 0);
  const wrong = binaries
    .filter(({ archs }) => archs.join() !== arch)
    .map(({ path, archs }) => `${path} is ${archs.join(" and ")}, not ${arch}`);
  const required = [
    "Contents/MacOS/Pochimail",
    ...nativePackages(arch).map((name) => `${unpacked}/${name}`),
  ];
  const missing = required
    .filter((pattern) => !binaries.some(({ path }) => new RegExp(`^${pattern}$`).test(path)))
    .map((pattern) => `missing ${pattern.replaceAll("\\", "")}`);
  return [...wrong, ...missing];
};
