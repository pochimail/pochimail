import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";

export interface FolderWriter {
  write(
    folder: string,
    segments: readonly string[],
    fileName: string,
    bytes: Uint8Array,
  ): AsyncResult<string, StorageError>;
  reachable(folder: string): Promise<boolean>;
}
