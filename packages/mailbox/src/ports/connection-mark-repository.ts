import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { ConnectionMark } from "../policies/connections.ts";

export interface AccountMark {
  readonly accountId: AccountId;
  readonly domain: string;
  readonly mark: ConnectionMark;
}

export interface ConnectionMarkRepository {
  list(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly AccountMark[], StorageError>;
  set(
    ws: WorkspaceId,
    mark: Omit<AccountMark, "mark"> & { readonly mark: ConnectionMark | null },
  ): AsyncResult<void, StorageError>;
}
