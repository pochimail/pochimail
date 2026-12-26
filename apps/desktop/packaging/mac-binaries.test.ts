import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkMacBinaries } from "./mac-binaries.ts";

const thin = (cpu: number): Buffer => {
  const header = Buffer.alloc(32);
  header.writeUInt32LE(0xfeedfacf, 0);
  header.writeUInt32LE(cpu, 4);
  return header;
};
const x64 = thin(0x01000007);
const arm64 = thin(0x0100000c);
const fat = Buffer.alloc(48);
fat.writeUInt32BE(0xcafebabe, 0);
fat.writeUInt32BE(2, 4);
fat.writeUInt32BE(0x01000007, 8);
fat.writeUInt32BE(0x0100000c, 28);

const modules = "Contents/Resources/app.asar.unpacked/node_modules";
const llama = `${modules}/@node-llama-cpp/mac-arm64-metal/bins/mac-arm64-metal/llama-addon.node`;
const complete = [
  "Contents/MacOS/Pochimail",
  llama,
  `${modules}/better-sqlite3-multiple-ciphers/prebuilds/darwin-arm64.node`,
  `${modules}/@img/sharp-darwin-arm64/lib/sharp.node`,
  `${modules}/@img/sharp-libvips-darwin-arm64/lib/libvips.dylib`,
  `${modules}/@reflink/reflink-darwin-arm64/reflink.node`,
];

describe("macOS native binaries", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
  const app = (files: Record<string, Buffer>): string => {
    const dir = mkdtempSync(join(tmpdir(), "mac-binaries-"));
    dirs.push(dir);
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(join(dir, file, ".."), { recursive: true });
      writeFileSync(join(dir, file), content);
    }
    return dir;
  };
  const files = Object.fromEntries(complete.map((file) => [file, arm64]));

  // Guards: an app for one processor shipping code for the other, or without a native binary it needs.
  it("accepts only the app's own processor, with every native binary", () => {
    expect(
      checkMacBinaries(app({ ...files, "Contents/Info.plist": Buffer.from("x") }), "arm64"),
    ).toEqual([]);
    const { [llama]: _, ...withoutLlama } = files;
    const problems = checkMacBinaries(
      app({ ...withoutLlama, "Contents/extra.node": x64, "Contents/both.dylib": fat }),
      "arm64",
    );
    expect(problems.sort()).toEqual([
      "Contents/both.dylib is x64 and arm64, not arm64",
      "Contents/extra.node is x64, not arm64",
      `missing ${modules}/@node-llama-cpp/mac-arm64-metal/.*llama-addon.node`,
    ]);
  });
});
