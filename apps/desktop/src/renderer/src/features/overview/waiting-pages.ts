import type { EmailType } from "@pochimail/classification/model/email-type";

/** One sender an attention filter counts, in one account: only what the store keeps (ADR 0014). */
export type WaitingSender = {
  readonly accountId: string;
  readonly senderKey: string;
  readonly domain: string | null;
  readonly emails: number;
  /** When its oldest counted email arrived (ISO). */
  readonly firstAt: string;
};

/** One account's senders of one type, oldest first: what is loaded and not shown yet, and where its list goes on. */
export type WaitingStream = {
  readonly accountId: string;
  readonly type: EmailType;
  readonly loaded: readonly WaitingSender[];
  /** `undefined` before the first page, `null` once the list has no more. */
  readonly cursor: string | null | undefined;
};

export type FetchWaiting = (stream: WaitingStream) => Promise<{
  readonly items: readonly WaitingSender[];
  readonly nextCursor: string | null;
  /** The worker's clock when it answered (ISO). */
  readonly asOf: string;
}>;

/** Every account and type, nothing loaded: an attention count covers every type, so its list does too. */
export const firstStreams = (
  accountIds: readonly string[],
  types: readonly EmailType[],
): WaitingStream[] =>
  accountIds.flatMap((accountId) =>
    types.map((type) => ({ accountId, type, loaded: [], cursor: undefined })),
  );

/** The stream with something loaded, or nothing left to load. */
async function filled(
  stream: WaitingStream,
  fetch: FetchWaiting,
  seen: (asOf: string) => void,
): Promise<WaitingStream> {
  let next = stream;
  while (next.loaded.length === 0 && next.cursor !== null) {
    const page = await fetch(next);
    seen(page.asOf);
    next = { ...next, loaded: page.items, cursor: page.nextCursor };
  }
  return next;
}

const oldest = (streams: readonly WaitingStream[]): number => {
  let best = -1;
  streams.forEach((stream, index) => {
    const head = stream.loaded[0];
    const current = streams[best]?.loaded[0];
    if (head !== undefined && (current === undefined || head.firstAt < current.firstAt))
      best = index;
  });
  return best;
};

/**
 * The next `size` senders over every stream, oldest first: each stream is already oldest first, so the oldest head
 * is always the next one. `next` is null once every stream is shown in full; `asOf` is the worker's clock at the
 * last read, undefined when this page needed none.
 */
export async function nextWaitingPage(
  start: readonly WaitingStream[],
  fetch: FetchWaiting,
  size: number,
): Promise<{
  readonly rows: WaitingSender[];
  readonly next: WaitingStream[] | null;
  readonly asOf: string | undefined;
}> {
  let asOf: string | undefined;
  const seen = (at: string) => {
    asOf = at;
  };
  const streams = await Promise.all(start.map((stream) => filled(stream, fetch, seen)));
  const rows: WaitingSender[] = [];
  while (rows.length < size) {
    const index = oldest(streams);
    const stream = streams[index];
    const head = stream?.loaded[0];
    if (stream === undefined || head === undefined) break;
    rows.push(head);
    streams[index] = await filled({ ...stream, loaded: stream.loaded.slice(1) }, fetch, seen);
  }
  const more = streams.some((stream) => stream.loaded.length > 0 || stream.cursor !== null);
  return { rows, next: more ? streams : null, asOf };
}

/** One row per sender and account: a sender counted in two types adds up, and keeps its first (oldest) place. */
export function mergeSenders(rows: readonly WaitingSender[]): WaitingSender[] {
  const byKey = new Map<string, WaitingSender>();
  for (const row of rows) {
    const key = `${row.accountId}|${row.senderKey}`;
    const seen = byKey.get(key);
    byKey.set(key, seen === undefined ? row : { ...seen, emails: seen.emails + row.emails });
  }
  return [...byKey.values()];
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type AgeGroup = "older" | "week" | "today";

/** How long a sender has waited: whole days from a day, else whole hours (at least one). */
export const ageOf = (
  firstAt: string,
  now: number,
): { readonly group: AgeGroup; readonly unit: "days" | "hours"; readonly count: number } => {
  const waited = Math.max(0, now - Date.parse(firstAt));
  if (waited < DAY)
    return { group: "today", unit: "hours", count: Math.max(1, Math.floor(waited / HOUR)) };
  const days = Math.floor(waited / DAY);
  return { group: days > 7 ? "older" : "week", unit: "days", count: days };
};
