import type { EmailType } from "@pochimail/classification/model/email-type";

export type WaitingSender = {
  readonly accountId: string;
  readonly senderKey: string;
  /** The sender's newest email, and when it came. */
  readonly messageId: string;
  readonly lastAt: string;
  readonly domain: string | null;
  readonly emails: number;
  readonly firstAt: string;
};

export type OpenedSender = { readonly row: WaitingSender; readonly now: number };

export type WaitingStream = {
  readonly accountId: string;
  readonly type: EmailType;
  readonly loaded: readonly WaitingSender[];
  readonly cursor: string | null | undefined;
};

export type FetchWaiting = (stream: WaitingStream) => Promise<{
  readonly items: readonly WaitingSender[];
  readonly nextCursor: string | null;
  readonly asOf: string;
}>;

export const firstStreams = (
  accountIds: readonly string[],
  types: readonly EmailType[],
): WaitingStream[] =>
  accountIds.flatMap((accountId) =>
    types.map((type) => ({ accountId, type, loaded: [], cursor: undefined })),
  );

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

export const senderId = (row: WaitingSender): string => `${row.accountId}|${row.senderKey}`;

export function mergeSenders(rows: readonly WaitingSender[]): WaitingSender[] {
  const byKey = new Map<string, WaitingSender>();
  for (const row of rows) {
    const key = senderId(row);
    const seen = byKey.get(key);
    if (seen === undefined) {
      byKey.set(key, row);
      continue;
    }
    const { messageId, lastAt } = row.lastAt > seen.lastAt ? row : seen;
    byKey.set(key, { ...seen, messageId, lastAt, emails: seen.emails + row.emails });
  }
  return [...byKey.values()];
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type AgeGroup = "older" | "week" | "today";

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
