import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";

export interface ServiceFacts {
  readonly domain: string;
  readonly emails: number;
  readonly allSure: boolean;
  readonly accountMail: boolean;
  readonly categories: readonly string[];
  readonly documentKinds: readonly string[];
  readonly firstReceivedAt: string;
  readonly lastReceivedAt: string;
  readonly newest: { readonly accountId: AccountId; readonly messageId: MessageId };
}

export interface ServiceReads {
  services(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    q: { readonly exceptDomains: readonly string[] },
  ): AsyncResult<readonly ServiceFacts[], StorageError>;
}
