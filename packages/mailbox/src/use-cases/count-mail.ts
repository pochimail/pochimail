import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { READ_DEPTHS, type ReadDepth, sinceOfDepth } from "../policies/read-depth.ts";
import type { MailCountPage, MailHistory, ReadSince } from "../ports/mail-history.ts";
import type { SyncCursor } from "../ports/mail-reader.ts";

interface DepthCount {
  readonly depth: ReadDepth;
  readonly since: ReadSince;
  /** Messages reading back to this depth would add. */
  readonly count: number;
  readonly final: boolean;
  readonly minutes: number;
}

export interface MailCount {
  /** How far back the account is read already; null before its first read. */
  readonly read: { readonly since: ReadSince } | null;
  readonly depths: readonly DepthCount[];
  /** False while asking again would tell more. */
  readonly done: boolean;
}

/**
 * How much mail each depth holds, one provider page per call. What was counted is kept in memory
 * for the account and day, so asking again once done costs no request.
 */
export class CountMail<E extends Error> {
  private readonly counted = new Map<AccountId, { asked: string; page: MailCountPage }>();

  constructor(
    private readonly deps: {
      readonly historyOf: (accountId: AccountId) => MailHistory<E>;
      readonly clock: Clock;
    },
  ) {}

  async execute(
    { accountId, cursor }: { readonly accountId: AccountId; readonly cursor: SyncCursor | null },
    signal: CancelSignal,
  ): AsyncResult<MailCount, E> {
    const history = this.deps.historyOf(accountId);
    const read = cursor === null ? null : { since: history.sinceOf(cursor) };
    const now = this.deps.clock.now();
    const dates = READ_DEPTHS.map((depth) => sinceOfDepth(depth, now));
    // Read to the beginning, no depth adds anything: there is nothing to ask the provider.
    if (read !== null && read.since === null)
      return ok({ read, depths: nothingMore(dates), done: true });
    const since = read?.since ? [...dates, read.since] : dates;
    const asked = JSON.stringify(since);

    const kept = this.counted.get(accountId);
    let page = kept?.asked === asked ? kept.page : undefined;
    if (page === undefined || page.next !== null) {
      const next = await history.countSince(since, page?.next ?? null, signal);
      if (!next.ok) return err(next.error);
      page = next.value;
      this.counted.set(accountId, { asked, page });
    }

    return ok({ read, depths: depthsOf(page, dates, read), done: page.next === null });
  }
}

const nothingMore = (dates: readonly ReadSince[]): DepthCount[] =>
  READ_DEPTHS.map((depth, i) => ({
    depth,
    since: dates[i] ?? null,
    count: 0,
    final: true,
    minutes: 0,
  }));

function depthsOf(
  { depths, perMinute }: MailCountPage,
  dates: readonly ReadSince[],
  read: MailCount["read"],
): DepthCount[] {
  // The date already read is asked last.
  const had = read?.since ? depths[dates.length] : undefined;
  return READ_DEPTHS.map((depth, i) => {
    const { found = 0, final = false } = depths[i] ?? {};
    const count = Math.max(found - (had?.found ?? 0), 0);
    return {
      depth,
      since: dates[i] ?? null,
      count,
      final: final && (had?.final ?? true),
      minutes: Math.ceil(count / perMinute),
    };
  });
}
