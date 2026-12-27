import type { Account } from "@pochimail/accounts/model/account";
import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";

export interface DisplayReader {
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<
    readonly { id: string; sender: string; domain: string; accountMail: boolean }[],
    DomainError
  >;
}

export interface ReviewProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly uow: WorkflowUnitOfWork;
  readonly clock: Clock;
  readonly displayFor?: (account: Account) => DisplayReader;
}
