import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { Proof } from "../policies/connections.ts";

export type CompanyProof = Proof & { readonly domain: string };

export type MailSummary = {
  readonly emails: number;
  readonly opened: number;
  readonly lastReceivedAt: string | null;
};

export interface ConnectionReads {
  proofs(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    q: { readonly exceptDomains: readonly string[]; readonly domain?: string },
  ): AsyncResult<readonly CompanyProof[], StorageError>;
  /** What is in the mailbox from a company, without the mail moved to Trash. */
  summary(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    domain: string,
  ): AsyncResult<MailSummary, StorageError>;
  lastEmails(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    domains: readonly string[],
  ): AsyncResult<ReadonlyMap<string, string>, StorageError>;
}
