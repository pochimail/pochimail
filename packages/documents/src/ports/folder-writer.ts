import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";

/** Writes into the folder the person chose (ADR 0010). Paths are relative to the folder. */
export interface FolderWriter {
  /**
   * Creates the file under `segments` (folders made as needed) and never replaces one that exists: a taken name
   * gets a numbered variant. Answers the path it ended up at.
   */
  write(
    folder: string,
    segments: readonly string[],
    fileName: string,
    bytes: Uint8Array,
  ): AsyncResult<string, StorageError>;
  /** The file's bytes, or null when it is gone or larger than `maxBytes`. */
  read(
    folder: string,
    path: string,
    maxBytes: number,
  ): AsyncResult<Uint8Array | null, StorageError>;
}
