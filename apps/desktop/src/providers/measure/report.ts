import type { CancelSignal } from "@pochimail/kernel/common";
import { DomainError, RateLimited } from "@pochimail/kernel/errors";
import type { Result } from "@pochimail/kernel/result";
import { isWithin, READ_DEPTHS, sinceOfDepth } from "@pochimail/mailbox/policies/read-depth";
import type { MailCountPage, MailHistory } from "@pochimail/mailbox/ports/mail-history";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";

/** Enough to time a read, and no more than the app reads in one page of any provider. */
const SAMPLE = 500;
const LABELS = ["1 month", "3 months", "6 months", "1 year", "3 years", "everything"];

export interface Target {
  readonly provider: MailHistory & Pick<MailReader, "sync">;
  /** HTTP requests sent so far; null where the protocol has none to count. */
  readonly requests: () => number | null;
  /** The statuses of the replies that asked to slow down. */
  readonly throttled: () => readonly number[];
}

interface Console {
  readonly say: (line: string) => void;
  readonly now: () => Date;
  readonly sleep: (ms: number) => Promise<unknown>;
  readonly signal: CancelSignal;
}

/** Waits out a throttled call, as the app would; anything else ends the run. */
async function patiently<T>(
  call: () => Promise<Result<T, Error>>,
  { say, sleep }: Console,
): Promise<T> {
  for (;;) {
    const result = await call();
    if (result.ok) return result.value;
    if (!(result.error instanceof RateLimited)) throw result.error;
    const wait = result.error.retryAfterMs ?? 60_000;
    say(`waiting ${Math.ceil(wait / 1000)} s, as asked`);
    await sleep(wait);
  }
}

const requestsSince = (target: Target, before: number | null): string => {
  const now = target.requests();
  return now === null || before === null ? "requests not counted" : `${now - before} requests`;
};

async function count(target: Target, console: Console): Promise<readonly number[]> {
  const { say, now, signal } = console;
  const dates = READ_DEPTHS.map((depth) => sinceOfDepth(depth, now()));
  const started = now().getTime();
  const seconds = () => ((now().getTime() - started) / 1000).toFixed(1);
  const before = target.requests();
  const settled = new Set<number>();
  let page: MailCountPage | undefined;
  let pages = 0;
  do {
    const next = page?.next ?? null;
    page = await patiently(() => target.provider.countSince(dates, next, signal), console);
    pages += 1;
    for (const [i, { found, final }] of page.depths.entries())
      if (final && !settled.has(i)) {
        settled.add(i);
        say(`count ${LABELS[i]}: ${found} after ${seconds()} s`);
      }
  } while (page.next !== null);
  say(`counting: ${pages} pages, ${requestsSince(target, before)}, ${seconds()} s`);
  say(`pace expected: ${page.perMinute} messages a minute`);
  return page.depths.map((depth) => depth.found);
}

/** Reads the last month as the app would until the sample is full; nothing read is kept. */
async function read(target: Target, counted: number, console: Console): Promise<void> {
  const { say, now, signal } = console;
  const since = sinceOfDepth(1, now());
  const started = now().getTime();
  const before = target.requests();
  let cursor: SyncCursor = target.provider.readingFrom(null, since);
  let messages = 0;
  let older = 0;
  let more = true;
  while (more && messages < SAMPLE) {
    const batch = await patiently(() => target.provider.sync(cursor, signal), console);
    messages += batch.messages.length;
    older += batch.messages.filter((m) => !isWithin(m.receivedAt, since)).length;
    cursor = batch.nextCursor;
    more = batch.hasMore;
  }
  const seconds = Math.max(now().getTime() - started, 1) / 1000;
  say(
    `reading: ${messages} messages in ${seconds.toFixed(1)} s (${(messages / seconds).toFixed(1)} a second), ${requestsSince(target, before)}`,
  );
  say(`older than the date asked: ${older}`);
  if (!more) say(`last month, whole: read ${messages}, counted ${counted}`);
}

/** Prints figures only: no id, address, subject, folder name or provider message. */
export async function report(target: Target, console: Console): Promise<boolean> {
  try {
    const [month = 0] = await count(target, console);
    await read(target, month, console);
    return true;
  } catch (cause) {
    console.say(`stopped: ${cause instanceof DomainError ? cause.code : "unexpected failure"}`);
    return false;
  } finally {
    const statuses = target.throttled();
    console.say(
      statuses.length === 0
        ? "throttled replies: none"
        : `throttled replies: ${statuses.length} (status ${[...new Set(statuses)].join(", ")})`,
    );
  }
}
