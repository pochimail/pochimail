import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { LearnedRule } from "../model/learned-rule.ts";

export interface LearnedRuleRepository {
  /** The rules of these senders of the account; a sender without one is left out. */
  listForSenders(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHashes: readonly string[],
  ): AsyncResult<readonly LearnedRule[], StorageError>;
  /** One rule per sender: saving again replaces it. */
  save(rule: LearnedRule): AsyncResult<void, StorageError>;
  /** Forgets the sender's rule; nothing happens when there is none. */
  delete(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHash: string,
  ): AsyncResult<void, StorageError>;
}
