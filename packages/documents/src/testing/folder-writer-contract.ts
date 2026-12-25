import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { FolderWriter } from "../ports/folder-writer.ts";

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
  check("the folder written to is reachable (guards a working folder shown as gone)", async (s) => {
    expect(await s.writer.reachable(s.folder)).toBe(true);
  }),
];

export function folderWriterContract(
  make: () => FolderWriterSetup | Promise<FolderWriterSetup>,
): void {
  registerContract("FolderWriter contract", folderWriterChecks, make);
}
