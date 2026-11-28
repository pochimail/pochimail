import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";

/** Writes into the folder the person chose (ADR 0010). */
export interface FolderWriter {
  /** Creates the file and never replaces one that exists: a taken name gets a numbered variant. */
  write(folder: string, fileName: string, bytes: Uint8Array): AsyncResult<void, StorageError>;
}
