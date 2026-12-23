import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { oldestWaitingDays } from "../policies/waiting-age.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

const PAGE = 500;

export interface SummarizeMailboxRequest {
  readonly workspaceId: WorkspaceId;
  readonly accountIds: readonly AccountId[];
}

export interface MailboxSummary {
  readonly accounts: number;
  readonly emails: number;
  readonly categories: Readonly<Record<string, number>>;
  readonly signals: Readonly<Record<string, number>>;
  readonly waiting: number;
  readonly toReview: number;
  readonly oldestWaitingDays: number;
}

export class SummarizeMailbox {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork; readonly clock: Clock }) {}

  async execute(
    request: SummarizeMailboxRequest,
  ): AsyncResult<MailboxSummary, StorageError | NotFound> {
    const { uow, clock } = this.deps;
    const categories: Record<string, number> = {};
    let emails = 0;
    for (const accountId of request.accountIds) {
      let cursor: string | undefined;
      do {
        const page = await uow.reads.mailboxFacts.query(request.workspaceId, {
          accountId,
          limit: PAGE,
          ...(cursor === undefined ? {} : { cursor }),
        });
        if (!page.ok) return page;
        for (const m of page.value.items)
          categories[m.category] = (categories[m.category] ?? 0) + 1;
        emails += page.value.items.length;
        cursor = page.value.nextCursor ?? undefined;
      } while (cursor !== undefined);
    }
    const attention = await uow.reads.mailboxFacts.attention(
      request.workspaceId,
      request.accountIds,
    );
    if (!attention.ok) return attention;
    const { signals, waiting, toReview, oldestWaitingAt } = attention.value;
    return ok({
      accounts: request.accountIds.length,
      emails,
      categories,
      signals,
      waiting,
      toReview,
      oldestWaitingDays: oldestWaitingDays(oldestWaitingAt, clock.now()),
    });
  }
}
