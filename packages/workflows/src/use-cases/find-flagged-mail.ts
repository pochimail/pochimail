import { RefreshSignals } from "@pochimail/classification/use-cases/refresh-signals";
import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type DomainError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { FlaggedIds } from "@pochimail/mailbox/ports/mail-reader";
import type { MailProvider } from "../ports/mail-provider.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";

const CURSOR_SCOPE = "flagged-mail";
const DONE = "done";
const AT = "at:";

interface FindFlaggedMailDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly provider: Pick<MailProvider, "flaggedIds">;
  readonly clock: Clock;
  readonly pause: () => Promise<void>;
}

/**
 * Reads once which of the mail stored before flags were read is flagged. Until the last page that
 * mail stays protected as unknown; a stopped run resumes from its own cursor.
 */
export class FindFlaggedMail {
  constructor(private readonly deps: FindFlaggedMailDeps) {}

  async execute(
    request: { workspaceId: WorkspaceId; accountId: AccountId },
    signal: CancelSignal,
  ): AsyncResult<void, DomainError> {
    const { uow, provider, clock, pause } = this.deps;
    const { workspaceId, accountId } = request;
    const stored = await uow.reads.cursors.get(workspaceId, accountId, CURSOR_SCOPE);
    if (!stored.ok) return stored;
    const token = stored.value?.token;
    if (token === DONE) return ok(undefined);

    let page = token?.startsWith(AT) ? token.slice(AT.length) : null;
    do {
      if (signal.aborted) return err(new Cancelled());
      const found = await provider.flaggedIds(page, signal);
      if (!found.ok) return found;
      const saved = await this.save(request, found.value, signal);
      if (!saved.ok) return saved;
      page = found.value.next;
      await pause();
    } while (page !== null);

    const refreshed = await new RefreshSignals({ uow, clock, pause }).execute(request, signal);
    return refreshed.ok ? ok(undefined) : refreshed;
  }

  private save(
    { workspaceId, accountId }: { workspaceId: WorkspaceId; accountId: AccountId },
    { ids, next }: FlaggedIds,
    signal: CancelSignal,
  ): AsyncResult<void, DomainError> {
    return this.deps.uow.run(async (tx) => {
      // The account may have been removed while the provider answered.
      const account = await tx.repositories.accounts.get(workspaceId, accountId);
      if (!account.ok) return account;
      const { messages, cursors } = tx.repositories;
      const marked = await messages.markFlagged(workspaceId, accountId, ids);
      if (!marked.ok) return marked;
      if (next === null) {
        const settled = await messages.settleFlagged(workspaceId, accountId);
        if (!settled.ok) return settled;
      }
      const position = next === null ? DONE : `${AT}${next}`;
      return cursors.set(workspaceId, accountId, { scope: CURSOR_SCOPE, token: position });
    }, signal);
  }
}
