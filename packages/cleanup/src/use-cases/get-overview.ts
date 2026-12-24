import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { oldestWaitingDays } from "../policies/waiting-age.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

export interface OverviewFigures {
  readonly archived: number;
  readonly savedCount: number;
  readonly savedSize: number;
  readonly deletableSize: number;
  readonly unsubscribed: number;
  readonly totalSize: number;
  readonly mailboxSize: number;
}

export interface OverviewNumbers {
  readonly scanned: number;
  readonly toReview: number;
  readonly waiting: number;
  readonly deadlines: number;
  readonly important: number;
  readonly oldestWaitingDays: number;
  readonly figures: OverviewFigures;
}

export class GetOverview {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork; readonly clock: Clock }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountId?: AccountId,
  ): AsyncResult<OverviewNumbers, StorageError | NotFound> {
    const accounts = await this.deps.uow.reads.mailboxFacts.accountIds(workspaceId);
    if (!accounts.ok) return accounts;
    const ids = accounts.value.filter((id) => accountId === undefined || id === accountId);
    const attention = await this.deps.uow.reads.mailboxFacts.attention(workspaceId, ids);
    if (!attention.ok) return attention;
    const rows = await this.deps.uow.reads.mailboxFacts.figures(workspaceId, ids);
    if (!rows.ok) return rows;
    const figures = {
      archived: 0,
      savedCount: 0,
      savedSize: 0,
      deletableSize: 0,
      unsubscribed: 0,
      totalSize: 0,
      mailboxSize: 0,
    };
    let scanned = 0;
    for (const row of rows.value) {
      scanned += row.emails;
      figures.archived += row.archived;
      figures.savedCount += row.savedCount;
      figures.savedSize += row.savedSize;
      figures.deletableSize += row.deletableSize;
      figures.unsubscribed += row.unsubscribed;
      figures.totalSize += row.totalSize;
      figures.mailboxSize += row.mailboxSize;
    }
    const { waiting, deadlines, important, toReview, oldestWaitingAt } = attention.value;
    return ok({
      scanned,
      toReview,
      waiting,
      deadlines,
      important,
      oldestWaitingDays: oldestWaitingDays(oldestWaitingAt, this.deps.clock.now()),
      figures,
    });
  }
}
