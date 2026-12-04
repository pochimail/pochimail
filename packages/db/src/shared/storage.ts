import { StorageError } from "@pochimail/kernel/errors";
import { err, type Result } from "@pochimail/kernel/result";
import type { SenderHasher } from "@pochimail/mailbox/ports/sender-hasher";
import type Database from "better-sqlite3-multiple-ciphers";

/**
 * One encrypted database file: a single writer connection and a read-only one (ADR 0005).
 * Readers see only committed data; every write, and every statement that must not interleave with
 * a transaction, goes through `exclusive`.
 */
export interface Storage {
  readonly writer: Database.Database;
  readonly reader: Database.Database;
  /** Keyed sender digest; the key itself is never exposed (ADR 0014). */
  readonly senderHasher: SenderHasher;
  /** Runs `fn` after every earlier exclusive call settled. Do not call it from inside `fn`. */
  exclusive<T>(fn: () => Promise<T> | T): Promise<T>;
  /** True while running inside `exclusive` (a transaction or queue statement). */
  inExclusive(): boolean;
  close(): void;
}

/**
 * Like `exclusive`, but answers `Err(StorageError)` instead of hanging when called from inside an
 * exclusive section (for example the job queue or a nested `UnitOfWork.run` inside `run`'s work).
 */
export function exclusiveResult<T, E>(
  storage: Storage,
  fn: () => Promise<Result<T, E>>,
): Promise<Result<T, E | StorageError>> {
  if (storage.inExclusive()) {
    return Promise.resolve(
      err(
        new StorageError(
          "Storage was called from inside a UnitOfWork transaction; use the transaction instead",
        ),
      ),
    );
  }
  return storage.exclusive(fn);
}
