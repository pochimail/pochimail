// Guards: the real folder writer corrupting a file, replacing one the person already has, or failing quietly.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { folderWriterContract } from "@pochimail/documents/testing/folder-writer-contract";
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

it("numbers a taken name before the extension and reports a folder that does not exist", async () => {
  const folder = fresh();
  const writer = createNodeFolderWriter();
  await writer.write(folder, [], "a.pdf", new Uint8Array([1]));
  await writer.write(folder, [], "a.pdf", new Uint8Array([2]));
  expect(readdirSync(folder).sort()).toEqual(["a (1).pdf", "a.pdf"]);
  const missing = await writer.write(join(folder, "nope"), ["PDFs"], "a.pdf", new Uint8Array([1]));
  expect(!missing.ok && missing.error.code).toBe("storage.failed");
});
