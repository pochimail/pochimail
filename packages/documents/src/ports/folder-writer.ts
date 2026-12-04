import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";

/** Writes into the folder the person chose (ADR 0010), and moves what Pochimail saved there. Paths are relative to the folder. */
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
  /** The files directly in the folder, not its sub-folders. */
  list(folder: string): AsyncResult<readonly string[], StorageError>;
  sha256Of(folder: string, path: string): AsyncResult<string, StorageError>;
  /** Moves a file under `segments` with the same no-replace rule as `write`; answers its new path. */
  move(
    folder: string,
    from: string,
    segments: readonly string[],
    fileName: string,
  ): AsyncResult<string, StorageError>;
}
