import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SenderStats } from "../model/sender-score.ts";

/** Per-sender counts of one account as plain data; the adapter maps them from the mailbox and the Keep rules. */
export interface SenderStatsSource {
  forAccount(
    ws: WorkspaceId,
    accountId: AccountId,
  ): AsyncResult<readonly SenderStats[], StorageError>;
}
