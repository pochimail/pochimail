import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type Entry = readonly [size: number, png: Buffer];

const ENTRY_BYTES = 16;
const HEADER_BYTES = 6;

export const ico = (entries: readonly Entry[]): Buffer => {
  const head = Buffer.alloc(HEADER_BYTES + ENTRY_BYTES * entries.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(entries.length, 4);
  let offset = head.length;
  entries.forEach(([size, png], i) => {
    const at = HEADER_BYTES + i * ENTRY_BYTES;
    head.writeUInt8(size >= 256 ? 0 : size, at);
    head.writeUInt8(size >= 256 ? 0 : size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...entries.map(([, png]) => png)]);
};

export const hasIconutil = (): boolean => existsSync("/usr/bin/iconutil");

export const icns = (iconset: ReadonlyMap<string, Buffer>): Buffer => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-icns-"));
  const set = join(dir, "icon.iconset");
  const out = join(dir, "icon.icns");
  try {
    mkdirSync(set);
    for (const [name, png] of iconset) writeFileSync(join(set, name), png);
    execFileSync("iconutil", ["-c", "icns", set, "-o", out]);
    return readFileSync(out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
