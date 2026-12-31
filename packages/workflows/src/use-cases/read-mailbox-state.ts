import type { Account } from "@pochimail/accounts/model/account";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type DomainError } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { MailboxPlace } from "@pochimail/mailbox/ports/mail-reader";
import type { MailProvider } from "../ports/mail-provider.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";

export const MAILBOX_STATE_SCOPE = "mailbox-state";
const DONE = "done";

interface ReadMailboxStateDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly provider: Pick<MailProvider, "mailboxState" | "missingIds">;
  readonly pause: () => Promise<void>;
}

/**
 * Reads once where the mail already stored is: inbox, archived, trashed or deleted. Nothing is
 * written until every listing has been read to its end, so a partial one never hides mail.
 */
export class ReadMailboxState {
  constructor(private readonly deps: ReadMailboxStateDeps) {}

  async execute(
    request: { workspaceId: WorkspaceId; accountId: Account["id"] },
    signal: CancelSignal,
  ): AsyncResult<void, DomainError> {
    const { uow, provider, pause } = this.deps;
    const { workspaceId, accountId } = request;
    if (provider.mailboxState === undefined || provider.missingIds === undefined)
      return ok(undefined);
    const stored = await uow.reads.cursors.get(workspaceId, accountId, MAILBOX_STATE_SCOPE);
    if (!stored.ok) return stored;
    if (stored.value?.token === DONE) return ok(undefined);

    // Taken before the listings: mail trashed while they are read stays trashed.
    const binned = await uow.reads.messages.listTrashedIds(workspaceId, accountId);
    if (!binned.ok) return binned;
    const found: Record<MailboxPlace, MessageId[]> = { inbox: [], trash: [], kept: [] };
    let page: string | null = null;
    do {
      if (signal.aborted) return err(new Cancelled());
      const listed = await provider.mailboxState(page, signal);
      if (!listed.ok) return listed;
      for (const id of listed.value.ids) found[listed.value.place].push(id);
      page = listed.value.next;
      await pause();
    } while (page !== null);

    const applied = await uow.run(async (tx) => {
      // The account may have been removed while the provider answered.
      const account = await tx.repositories.accounts.get(workspaceId, accountId);
      if (!account.ok) return account;
      return tx.repositories.messages.applyMailboxState(
        workspaceId,
        accountId,
        found,
        binned.value,
      );
    }, signal);
    if (!applied.ok) return applied;
    // Unlisted is not yet deleted: mail can move while a listing is read.
    const missing = await provider.missingIds(applied.value, signal);
    if (!missing.ok) return missing;
    return uow.run(async (tx) => {
      const account = await tx.repositories.accounts.get(workspaceId, accountId);
      if (!account.ok) return account;
      const { messages, cursors } = tx.repositories;
      const marked = await messages.markTrashed(workspaceId, accountId, missing.value);
      if (!marked.ok) return marked;
      return cursors.set(workspaceId, accountId, { scope: MAILBOX_STATE_SCOPE, token: DONE });
    }, signal);
  }
}
