import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { RecentCounts } from "../ports/mailbox-facts.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The last seven days for the Overview's quiet day, for all accounts or one: what came in and what was handled. */
export class GetWeek {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork; readonly clock: Clock }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountId?: AccountId,
  ): AsyncResult<RecentCounts, StorageError> {
    const { mailboxFacts } = this.deps.uow.reads;
    const stored = await mailboxFacts.accountIds(workspaceId);
    if (!stored.ok) return stored;
    const ids = stored.value.filter((id) => accountId === undefined || id === accountId);
    const since = new Date(this.deps.clock.now().getTime() - WEEK_MS).toISOString();
    return mailboxFacts.recentCounts(workspaceId, ids, since);
  }
}
