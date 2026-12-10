import type { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { FolderWriter } from "../ports/folder-writer.ts";

export interface FakeFolderWriter extends FolderWriter {
  readonly faults: Faults<StorageError>;
  /** Every file, as `folder/path`, with its bytes. */
  files(): ReadonlyMap<string, Uint8Array>;
  /** Puts a file in place as if the person had put it there: `folder/path`. */
  seed(path: string, bytes: Uint8Array): void;
}

export function createFakeFolderWriter(): FakeFolderWriter {
  const written = new Map<string, Uint8Array>();
  const faults = createFaults<StorageError>();
  /** A free `folder/path`: a taken name gets "name (n)" before its extension. */
  const free = (folder: string, segments: readonly string[], fileName: string): string => {
    const dir = [folder, ...segments].join("/");
    const dot = fileName.lastIndexOf(".");
    const [stem, ext] = dot > 0 ? [fileName.slice(0, dot), fileName.slice(dot)] : [fileName, ""];
    let path = `${dir}/${fileName}`;
    for (let n = 1; written.has(path); n += 1) path = `${dir}/${stem} (${n})${ext}`;
    return path;
  };
  const relative = (folder: string, path: string) => path.slice(folder.length + 1);
  return {
    faults,
    files: () => written,
    seed: (path, bytes) => void written.set(path, bytes.slice()),
    async write(folder, segments, fileName, bytes) {
      const failure = faults.take();
      if (failure) return err(failure);
      const path = free(folder, segments, fileName);
      written.set(path, bytes.slice());
      return ok(relative(folder, path));
    },
    async read(folder, path, maxBytes) {
      const bytes = path.split("/").includes("..") ? undefined : written.get(`${folder}/${path}`);
      return ok(bytes === undefined || bytes.length > maxBytes ? null : bytes.slice());
    },
  };
}
