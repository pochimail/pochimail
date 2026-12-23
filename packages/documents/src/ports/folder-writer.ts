import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";

export interface FolderWriter {
  write(
    folder: string,
    segments: readonly string[],
    fileName: string,
    bytes: Uint8Array,
  ): AsyncResult<string, StorageError>;
  read(
    folder: string,
    path: string,
    maxBytes: number,
  ): AsyncResult<Uint8Array | null, StorageError>;
  reachable(folder: string): Promise<boolean>;
}
