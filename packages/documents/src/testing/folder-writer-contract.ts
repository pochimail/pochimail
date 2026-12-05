import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { FolderWriter } from "../ports/folder-writer.ts";

/** A writer, the folder to write into, and a way to read back what the folder holds. */
export interface FolderWriterSetup {
  readonly writer: FolderWriter;
  readonly folder: string;
  contents(): Promise<readonly Uint8Array[]>;
}

const bytes = (...n: number[]) => new Uint8Array(n);

export const folderWriterChecks: readonly Check<FolderWriterSetup>[] = [
  check("a written file holds exactly the bytes given (guards a corrupted save)", async (s) => {
    unwrap(await s.writer.write(s.folder, [], "a.pdf", bytes(1, 2, 3)));
    expect(await s.contents()).toEqual([bytes(1, 2, 3)]);
  }),
  check("a taken name is never overwritten (guards losing the person's own file)", async (s) => {
    unwrap(await s.writer.write(s.folder, ["PDFs"], "a.pdf", bytes(1)));
    unwrap(await s.writer.write(s.folder, ["PDFs"], "a.pdf", bytes(2)));
    const files = await s.contents();
    expect(files).toHaveLength(2);
    expect(files).toContainEqual(bytes(1));
    expect(files).toContainEqual(bytes(2));
  }),
  check(
    "a move keeps the bytes, makes the folders and never replaces a file (guards a lost file when tidying)",
    async (s) => {
      const first = unwrap(await s.writer.write(s.folder, [], "a.pdf", bytes(1)));
      unwrap(await s.writer.write(s.folder, ["Invoices", "x.com"], "b.pdf", bytes(2)));
      const moved = unwrap(await s.writer.move(s.folder, first, ["Invoices", "x.com"], "b.pdf"));
      expect(moved.startsWith("Invoices/x.com/b")).toBe(true);
      expect(unwrap(await s.writer.list(s.folder))).toEqual([]);
      expect(await s.contents()).toHaveLength(2);
      expect(await s.contents()).toContainEqual(bytes(1));
      expect(await s.contents()).toContainEqual(bytes(2));
    },
  ),
  check(
    "a file is read back from its path, and a missing or oversized one reads as nothing (guards a preview of a file that is gone)",
    async (s) => {
      const path = unwrap(await s.writer.write(s.folder, ["Invoices"], "a.pdf", bytes(1, 2, 3)));
      expect(unwrap(await s.writer.read(s.folder, path, 10))).toEqual(bytes(1, 2, 3));
      expect(unwrap(await s.writer.read(s.folder, path, 2))).toBeNull();
      expect(unwrap(await s.writer.read(s.folder, "Invoices/missing.pdf", 10))).toBeNull();
    },
  ),
  check(
    "a path outside the folder is never read (guards reading the person's other files)",
    async (s) => {
      unwrap(await s.writer.write(s.folder, [], "a.pdf", bytes(1)));
      expect(unwrap(await s.writer.read(s.folder, "../a.pdf", 10))).toBeNull();
    },
  ),
  check(
    "a file's hash and the files at the top are readable (guards missing a saved file)",
    async (s) => {
      const path = unwrap(await s.writer.write(s.folder, [], "a.pdf", bytes(1)));
      unwrap(await s.writer.write(s.folder, ["PDFs"], "b.pdf", bytes(2)));
      expect(unwrap(await s.writer.list(s.folder))).toEqual([path]);
      expect(unwrap(await s.writer.sha256Of(s.folder, path))).toMatch(/^[0-9a-f]{64}$/);
    },
  ),
];

/** Contract for any `FolderWriter`. `make` returns a fresh, empty folder. */
export function folderWriterContract(
  make: () => FolderWriterSetup | Promise<FolderWriterSetup>,
): void {
  registerContract("FolderWriter contract", folderWriterChecks, make);
}
