import type { Account } from "@pochimail/accounts/model/account";
import type { Clock } from "@pochimail/kernel/clock";
import type { DomainError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";

export interface ReviewProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly uow: WorkflowUnitOfWork;
  readonly clock: Clock;
  readonly displayFor?: (account: Account) => DisplayFieldsReader<DomainError>;
}
