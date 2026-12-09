// Guards: the real folder writer corrupting a file, replacing one the person already has, or failing quietly.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { folderWriterContract } from "@pochimail/documents/testing/folder-writer-contract";
import { unwrap } from "@pochimail/kernel/result";
import { afterEach, expect, it } from "vitest";
import { createNodeFolderWriter } from "./node-folder-writer.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
const fresh = () => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-docs-"));
  dirs.push(dir);
  return dir;
};

folderWriterContract(() => {
  const folder = fresh();
  return {
    writer: createNodeFolderWriter(),
    folder,
    contents: async () =>
      readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => new Uint8Array(readFileSync(join(entry.parentPath, entry.name)))),
  };
});

// Guards: a saved attachment that opens without the system's warning for a file from the internet.
it.runIf(process.platform === "darwin")("marks a saved file as downloaded on macOS", async () => {
  const folder = fresh();
  const path = unwrap(
    await createNodeFolderWriter().write(folder, [], "a.pdf", new Uint8Array([1])),
  );
  const mark = execFileSync("/usr/bin/xattr", ["-p", "com.apple.quarantine", join(folder, path)]);
  expect(mark.toString()).toMatch(/^0081;[0-9a-f]+;Pochimail;/);
});

it.runIf(process.platform === "win32")("marks a saved file as downloaded on Windows", async () => {
  const folder = fresh();
  const path = unwrap(
    await createNodeFolderWriter().write(folder, [], "a.pdf", new Uint8Array([1])),
  );
  expect(readFileSync(`${join(folder, path)}:Zone.Identifier`, "utf8")).toContain("ZoneId=3");
});

// Guards: a file that could not be marked staying on disk, or its failure reported as a plain write error.
it("removes a file it cannot mark and says so, with the mark failure as cause", async () => {
  const folder = fresh();
  const markFailure = new Error("no extended attributes here");
  const writer = createNodeFolderWriter(async () => {
    throw markFailure;
  });
  const result = await writer.write(folder, [], "a.pdf", new Uint8Array([1]));
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.error.message).toBe(
    "Could not mark the file as downloaded; this drive may not support it",
  );
  expect(result.error.cause).toBe(markFailure);
  expect(readdirSync(folder)).toEqual([]);
});

// Guards: a failed removal hiding the mark failure, or an unmarked file kept without a word.
it("reports both failures when the unmarked file cannot be removed", async () => {
  const folder = fresh();
  const markFailure = new Error("no extended attributes here");
  const writer = createNodeFolderWriter(async (path) => {
    rmSync(path);
    throw markFailure;
  });
  const result = await writer.write(folder, [], "a.pdf", new Uint8Array([1]));
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.error.message).toBe(
    "Could not mark the file as downloaded; this drive may not support it, and the unmarked file could not be removed",
  );
  const cause = result.error.cause;
  expect(cause).toBeInstanceOf(AggregateError);
  const [first, second] = (cause as AggregateError).errors;
  expect(first).toBe(markFailure);
  expect((second as { code?: unknown }).code).toBe("ENOENT");
});

it("numbers a taken name before the extension and reports a folder that does not exist", async () => {
  const folder = fresh();
  const writer = createNodeFolderWriter();
  await writer.write(folder, [], "a.pdf", new Uint8Array([1]));
  await writer.write(folder, [], "a.pdf", new Uint8Array([2]));
  expect(readdirSync(folder).sort()).toEqual(["a (1).pdf", "a.pdf"]);
  const missing = await writer.write(join(folder, "nope"), ["PDFs"], "a.pdf", new Uint8Array([1]));
  expect(!missing.ok && missing.error.code).toBe("storage.failed");
});

it("hashes a file bigger than one read, without loading it whole", async () => {
  const folder = fresh();
  const big = Buffer.alloc(8 * 1024 * 1024, 7);
  writeFileSync(join(folder, "big.pdf"), big);
  const hash = await createNodeFolderWriter().sha256Of(folder, "big.pdf");
  expect(unwrap(hash)).toBe(createHash("sha256").update(big).digest("hex"));
});

it("never reads through a link that leads out of the folder (guards a preview of the person's other files)", async () => {
  const folder = fresh();
  const outside = fresh();
  writeFileSync(join(outside, "secret.pdf"), "private");
  symlinkSync(join(outside, "secret.pdf"), join(folder, "linked.pdf"));
  expect(unwrap(await createNodeFolderWriter().read(folder, "linked.pdf", 1000))).toBeNull();
});
