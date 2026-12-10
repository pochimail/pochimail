import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SenderStats } from "../model/sender-score.ts";

export interface SenderStatsSource {
  forAccount(
    ws: WorkspaceId,
    accountId: AccountId,
  ): AsyncResult<readonly SenderStats[], StorageError>;
}
