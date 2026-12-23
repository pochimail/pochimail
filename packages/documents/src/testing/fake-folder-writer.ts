import { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { FolderWriter } from "../ports/folder-writer.ts";

export interface FakeFolderWriter extends FolderWriter {
  readonly faults: Faults<StorageError>;
  files(): ReadonlyMap<string, Uint8Array>;
  seed(path: string, bytes: Uint8Array): void;
  unplug(folder: string): void;
}

export function createFakeFolderWriter(): FakeFolderWriter {
  const written = new Map<string, Uint8Array>();
  const faults = createFaults<StorageError>();
  const unplugged = new Set<string>();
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
    unplug: (folder) => void unplugged.add(folder),
    reachable: async (folder) => !unplugged.has(folder),
    async write(folder, segments, fileName, bytes) {
      const failure = faults.take();
      if (failure) return err(failure);
      if (unplugged.has(folder)) return err(new StorageError("The folder is not there"));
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
