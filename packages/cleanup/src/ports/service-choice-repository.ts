import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { ServiceLevel } from "../policies/service-level.ts";

// What the person decided about one service of one account. A null level leaves the group to the rules.
export interface ServiceChoice {
  readonly accountId: AccountId;
  readonly domain: string;
  readonly level: ServiceLevel | null;
  readonly pinned: boolean;
}

export interface ServiceChoiceRepository {
  list(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly ServiceChoice[], StorageError>;
  save(ws: WorkspaceId, choice: ServiceChoice): AsyncResult<void, StorageError>;
  remove(ws: WorkspaceId, accountId: AccountId, domain: string): AsyncResult<void, StorageError>;
}
