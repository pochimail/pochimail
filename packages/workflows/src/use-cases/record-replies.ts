import type { AsyncResult } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";

/** Notes which senders the account's owner has answered, from the mail already stored. */
export class RecordReplies {
  constructor(private readonly deps: { readonly uow: WorkflowUnitOfWork }) {}

  /** How many senders were answered for the first time: their mail needs its signals again. */
  async execute({
    workspaceId,
    accountId,
  }: {
    workspaceId: WorkspaceId;
    accountId: AccountId;
  }): AsyncResult<number, DomainError> {
    const account = await this.deps.uow.reads.accounts.get(workspaceId, accountId);
    if (!account.ok) return account;
    return this.deps.uow.run((tx) =>
      tx.repositories.senders.countReplies(workspaceId, accountId, account.value.address),
    );
  }
}
