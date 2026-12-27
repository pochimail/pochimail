import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";

interface SenderDomain {
  readonly senderHash: string;
  readonly domain: string;
  readonly accountMail: boolean | null;
}

export interface SenderDomainRepository {
  of(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHashes: readonly string[],
  ): AsyncResult<ReadonlyMap<string, string>, StorageError>;
  hashesOf(
    ws: WorkspaceId,
    accountId: AccountId,
    domain: string,
  ): AsyncResult<readonly string[], StorageError>;
  record(
    ws: WorkspaceId,
    accountId: AccountId,
    entries: readonly SenderDomain[],
  ): AsyncResult<void, StorageError>;
}
