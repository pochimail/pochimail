import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { KeepRule } from "../model/keep-rule.ts";

export interface KeepRuleRepository {
  list(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHash: string,
  ): AsyncResult<readonly KeepRule[], StorageError>;
  save(rule: KeepRule): AsyncResult<void, StorageError>;
  remove(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHash: string,
  ): AsyncResult<void, StorageError>;
}
