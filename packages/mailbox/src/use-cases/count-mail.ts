import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { READ_DEPTHS, type ReadDepth, sinceOfDepth } from "../policies/read-depth.ts";
import type { MailCountPage, MailHistory, ReadSince } from "../ports/mail-history.ts";
import type { MailReader, SyncCursor } from "../ports/mail-reader.ts";

/** Fewer messages time the connection more than the reading. */
const SMALLEST_SAMPLE = 20;

export interface DepthCount {
  readonly depth: ReadDepth;
  readonly since: ReadSince;
  /** Messages reading back to this depth would add; null until the figure is certain. */
  readonly count: number | null;
  /** Null unless a read of this mailbox could be timed. */
  readonly minutes: number | null;
}

export interface MailCount {
  /** How far back the account is read already; null before its first read. */
  readonly read: { readonly since: ReadSince } | null;
  readonly depths: readonly DepthCount[];
  /** False while asking again would tell more. */
  readonly done: boolean;
}

export type CountedMail<E extends Error> = MailHistory<E> & Pick<MailReader<E>, "sync">;

interface Kept {
  readonly asked: string;
  readonly page: MailCountPage;
  /** Messages a minute; absent until timed, null where it could not be. */
  readonly pace?: number | null;
}

/**
 * How much mail each depth holds and how long reading it takes, one provider call at a time.
 * Once counted, one page is read as a sync would, and dropped, to time it. Both are kept in
 * memory for the account and day, so asking again once done costs no request.
 */
export class CountMail<E extends Error> {
  private readonly counted = new Map<AccountId, Kept>();

  constructor(private readonly deps: { readonly clock: Clock }) {}

  /** The dates each depth starts at today. */
  dates(): ReadSince[] {
    const now = this.deps.clock.now();
    return READ_DEPTHS.map((depth) => sinceOfDepth(depth, now));
  }

  async execute(
    {
      accountId,
      cursor,
      mail,
    }: {
      readonly accountId: AccountId;
      readonly cursor: SyncCursor | null;
      readonly mail: CountedMail<E>;
    },
    signal: CancelSignal,
  ): AsyncResult<MailCount, E> {
    const read = cursor === null ? null : { since: mail.sinceOf(cursor) };
    const dates = this.dates();
    // Read to the beginning, no depth adds anything: there is nothing to ask the provider.
    if (read !== null && read.since === null)
      return ok({ read, depths: nothingMore(dates), done: true });
    const since = read?.since ? [...dates, read.since] : dates;
    const asked = JSON.stringify(since);

    const found = this.counted.get(accountId);
    let kept = found?.asked === asked ? found : undefined;
    if (kept === undefined || kept.page.next !== null) {
      const next = await mail.countSince(since, kept?.page.next ?? null, signal);
      if (!next.ok) return err(next.error);
      kept = { asked, page: next.value };
    } else if (kept.pace === undefined) {
      kept = { ...kept, pace: await this.timed(mail, kept.page.perMinute, signal) };
    }
    this.counted.set(accountId, kept);

    return ok({
      read,
      depths: depthsOf(kept, dates, read),
      done: kept.page.next === null && kept.pace !== undefined,
    });
  }

  /** A first page is read faster than a long read, so the published limit still holds. */
  private async timed(
    mail: CountedMail<E>,
    limit: number | null,
    signal: CancelSignal,
  ): Promise<number | null> {
    const started = this.deps.clock.now().getTime();
    const batch = await mail.sync(null, signal);
    if (!batch.ok || batch.value.messages.length < SMALLEST_SAMPLE) return null;
    const elapsed = Math.max(this.deps.clock.now().getTime() - started, 1);
    return Math.min((batch.value.messages.length * 60_000) / elapsed, limit ?? Number.MAX_VALUE);
  }
}

const nothingMore = (dates: readonly ReadSince[]): DepthCount[] =>
  READ_DEPTHS.map((depth, i) => ({ depth, since: dates[i] ?? null, count: 0, minutes: null }));

function depthsOf(
  { page, pace }: Kept,
  dates: readonly ReadSince[],
  read: MailCount["read"],
): DepthCount[] {
  // The date already read is asked last.
  const had = read?.since ? page.depths[dates.length] : { found: 0, final: true };
  return READ_DEPTHS.map((depth, i) => {
    const { found = 0, final = false } = page.depths[i] ?? {};
    const count = final && had?.final ? Math.max(found - had.found, 0) : null;
    return {
      depth,
      since: dates[i] ?? null,
      count,
      minutes: count && pace ? Math.ceil(count / pace) : null,
    };
  });
}
