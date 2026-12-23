import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { LearnedRule } from "../model/learned-rule.ts";

export interface LearnedRuleRepository {
  listForSenders(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHashes: readonly string[],
  ): AsyncResult<readonly LearnedRule[], StorageError>;
  save(rule: LearnedRule): AsyncResult<void, StorageError>;
  delete(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHash: string,
  ): AsyncResult<void, StorageError>;
}
