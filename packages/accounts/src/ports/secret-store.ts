import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";

export interface SecretStore {
  get(key: string): AsyncResult<string | null, StorageError>;
  set(key: string, value: string): AsyncResult<void, StorageError>;
  remove(key: string): AsyncResult<void, StorageError>;
}
