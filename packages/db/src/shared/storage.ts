import { StorageError } from "@pochimail/kernel/errors";
import { err, type Result } from "@pochimail/kernel/result";
import type { SenderHasher } from "@pochimail/mailbox/ports/sender-hasher";
import type Database from "better-sqlite3-multiple-ciphers";

export interface Storage {
  readonly writer: Database.Database;
  readonly reader: Database.Database;
  readonly senderHasher: SenderHasher;
  exclusive<T>(fn: () => Promise<T> | T): Promise<T>;
  inExclusive(): boolean;
  close(): void;
}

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
