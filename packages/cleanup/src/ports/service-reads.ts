import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";

export interface ServiceFacts {
  readonly domain: string;
  readonly emails: number;
  readonly opened: number;
  readonly allSure: boolean;
  readonly accountMail: boolean;
  readonly categories: readonly string[];
  // Documents still shown, counted by kind.
  readonly documents: Readonly<Record<string, number>>;
  // Emails received in each calendar year (UTC), keyed "2026".
  readonly years: Readonly<Record<string, number>>;
  // Emails received in each calendar month of any year (UTC), keyed "01" to "12".
  readonly months: Readonly<Record<string, number>>;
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
