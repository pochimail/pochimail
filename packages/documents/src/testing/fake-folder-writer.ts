import type { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { FolderWriter } from "../ports/folder-writer.ts";

export interface FakeFolderWriter extends FolderWriter {
  readonly faults: Faults<StorageError>;
  /** Every file written, as `folder/name`, with its bytes. */
  files(): ReadonlyMap<string, Uint8Array>;
}

export function createFakeFolderWriter(): FakeFolderWriter {
  const written = new Map<string, Uint8Array>();
  const faults = createFaults<StorageError>();
  return {
    faults,
    files: () => written,
    async write(folder, fileName, bytes) {
      const failure = faults.take();
      if (failure) return err(failure);
      let path = `${folder}/${fileName}`;
      for (let n = 1; written.has(path); n += 1) path = `${folder}/${n}-${fileName}`;
      written.set(path, bytes.slice());
      return ok(undefined);
    },
  };
}
