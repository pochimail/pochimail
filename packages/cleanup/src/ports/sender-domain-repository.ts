import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";

/** One sender's registrable domain, keyed by the sender hash: never an address or a name (ADR 0014 addendum). */
export interface SenderDomain {
  readonly senderHash: string;
  readonly domain: string;
}

export interface SenderDomainRepository {
  /** The stored domain of each of these senders; a sender without one is left out. */
  of(
    ws: WorkspaceId,
    accountId: AccountId,
    senderHashes: readonly string[],
  ): AsyncResult<ReadonlyMap<string, string>, StorageError>;
  /** Remembers these domains; a sender already known keeps the newest one written. */
  record(
    ws: WorkspaceId,
    accountId: AccountId,
    entries: readonly SenderDomain[],
  ): AsyncResult<void, StorageError>;
}
