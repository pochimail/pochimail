import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { ACCOUNT_SEARCH_TERMS } from "@pochimail/mailbox/policies/account-event";
import type { MailProvider } from "../ports/mail-provider.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";
import { readAccountEvent } from "../read-account-event.ts";

const CURSOR_SCOPE = "account-events";
const DONE = "done";
const AT = "at:";

interface FindPastAccountEventsDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly provider: Pick<MailProvider, "searchSubjects">;
}

/**
 * Reads the mail stored before subjects were read: one search page per call, only likely matches,
 * only the account event written. It resumes from its own cursor and ends for good.
 */
export class FindPastAccountEvents {
  constructor(private readonly deps: FindPastAccountEventsDeps) {}

  async execute(
    { workspaceId, accountId }: { workspaceId: WorkspaceId; accountId: AccountId },
    signal: CancelSignal,
  ): AsyncResult<void, DomainError> {
    const { uow, provider } = this.deps;
    const stored = await uow.reads.cursors.get(workspaceId, accountId, CURSOR_SCOPE);
    if (!stored.ok) return stored;
    const token = stored.value?.token;
    if (token === DONE) return ok(undefined);

    const page = token?.startsWith(AT) ? token.slice(AT.length) : null;
    const found = await provider.searchSubjects(ACCOUNT_SEARCH_TERMS, page, signal);
    if (!found.ok) return found;
    const { messages, next } = found.value;

    return uow.run(async (tx) => {
      // The account may have been removed while the provider answered.
      const account = await tx.repositories.accounts.get(workspaceId, accountId);
      if (!account.ok) return account;
      const marked = await tx.repositories.messages.markAccountEvents(
        workspaceId,
        accountId,
        messages.map(readAccountEvent),
      );
      if (!marked.ok) return marked;
      return tx.repositories.cursors.set(workspaceId, accountId, {
        scope: CURSOR_SCOPE,
        token: next === null ? DONE : `${AT}${next}`,
      });
    });
  }
}
