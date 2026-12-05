import type { Account } from "@pochimail/accounts/model/account";
import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";

/** What a list needs to name a row: who sent each email, by id, live (the mailbox's display-fields port, structurally). */
export interface DisplayReader {
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly { id: string; sender: string; domain: string }[], DomainError>;
}

export interface ReviewProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly uow: WorkflowUnitOfWork;
  /** Where a sender's weekly volume ends. */
  readonly clock: Clock;
  /** Reads sender names from the provider; without it the lists show no names. */
  readonly displayFor?: (account: Account) => DisplayReader;
}
