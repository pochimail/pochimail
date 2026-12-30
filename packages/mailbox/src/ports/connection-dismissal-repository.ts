import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";

export interface Dismissal {
  readonly accountId: AccountId;
  readonly domain: string;
}

export interface ConnectionDismissalRepository {
  list(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly Dismissal[], StorageError>;
  add(ws: WorkspaceId, dismissal: Dismissal): AsyncResult<void, StorageError>;
  remove(ws: WorkspaceId, dismissal: Dismissal): AsyncResult<void, StorageError>;
}
