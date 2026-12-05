import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { MAILBOX_MONTHS, monthsEnding } from "../policies/mailbox-months.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

/** Counts only, never content (ADR 0014). */
export interface MailboxProfile {
  /** The window, oldest first, ending with the current month. */
  readonly months: readonly string[];
  /** Each type that holds mail: all its decided emails whatever their age, those already handled, and arrivals per month of the window. */
  readonly categories: readonly {
    readonly category: string;
    readonly emails: number;
    readonly handled: number;
    readonly monthly: readonly number[];
  }[];
  /** Each account with stored mail: its classified emails, like every count of the dashboard, and the size in bytes of all it stores. */
  readonly accounts: readonly {
    readonly accountId: AccountId;
    readonly emails: number;
    readonly size: number;
  }[];
}

/** The mailbox over time for the Overview's dashboard, for all accounts or one. Mail older than the window is in the totals only; mail dated later than now counts in the last month. */
export class GetMailboxProfile {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork; readonly clock: Clock }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountId?: AccountId,
  ): AsyncResult<MailboxProfile, StorageError | NotFound> {
    const { mailboxFacts } = this.deps.uow.reads;
    const stored = await mailboxFacts.accountIds(workspaceId);
    if (!stored.ok) return stored;
    const ids = stored.value.filter((id) => accountId === undefined || id === accountId);
    const counts = await mailboxFacts.monthlyCounts(workspaceId, ids);
    if (!counts.ok) return counts;
    const figures = await mailboxFacts.figures(workspaceId, ids);
    if (!figures.ok) return figures;
    const classified = await mailboxFacts.classifiedCounts(workspaceId, ids);
    if (!classified.ok) return classified;

    const months = monthsEnding(this.deps.clock.now(), MAILBOX_MONTHS);
    const last = months.length - 1;
    const byCategory = new Map<
      string,
      { category: string; emails: number; handled: number; monthly: number[] }
    >();
    for (const row of counts.value) {
      const entry = byCategory.get(row.category) ?? {
        category: row.category,
        emails: 0,
        handled: 0,
        monthly: months.map(() => 0),
      };
      entry.emails += row.emails;
      entry.handled += row.handled;
      const index = row.month > (months[last] ?? "") ? last : months.indexOf(row.month);
      if (index >= 0) entry.monthly[index] = (entry.monthly[index] ?? 0) + row.emails;
      byCategory.set(row.category, entry);
    }
    return ok({
      months,
      categories: [...byCategory.values()],
      accounts: figures.value.map((row) => ({
        accountId: row.accountId,
        emails: classified.value.find((item) => item.accountId === row.accountId)?.emails ?? 0,
        size: row.totalSize,
      })),
    });
  }
}
