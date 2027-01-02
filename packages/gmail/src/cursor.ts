import { furthestBack } from "@pochimail/mailbox/policies/read-depth";
import type { ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";

const GMAIL_CURSOR_SCOPE = "inbox";

export type GmailPosition =
  | {
      readonly kind: "backfill";
      /** Where history goes on from after the walk; empty until the walk has started. */
      readonly startHistoryId: string;
      readonly pageToken: string;
      readonly since: ReadSince;
      /** The dates the walk in hand lists between; `since` is reached by a later one if older. */
      readonly after: ReadSince;
      readonly before: ReadSince;
    }
  | {
      readonly kind: "history";
      readonly historyId: string;
      readonly pageToken: string;
      readonly since: ReadSince;
    };

/** A position without dates is written as before they existed. */
export function encodeCursor(position: GmailPosition): SyncCursor {
  const [kind, id, dates] =
    position.kind === "backfill"
      ? ["b", position.startHistoryId, [position.since, position.after, position.before]]
      : ["h", position.historyId, [position.since]];
  const parts = [kind, id, position.pageToken];
  if (dates.some((date) => date !== null)) parts.push(...dates.map((date) => date ?? ""));
  return { scope: GMAIL_CURSOR_SCOPE, token: parts.join("|") };
}

export function decodeCursor(cursor: SyncCursor | null): GmailPosition | null {
  if (cursor === null) return null;
  const [kind, id, pageToken = "", ...dates] = cursor.token.split("|");
  const [since, after, before] = [0, 1, 2].map((at) => dates[at] || null) as ReadSince[];
  if (kind === "b" && (id || dates.length > 0))
    return {
      kind: "backfill",
      startHistoryId: id ?? "",
      pageToken,
      since: since ?? null,
      after: after ?? null,
      before: before ?? null,
    };
  if (kind === "h" && id)
    return { kind: "history", historyId: id, pageToken, since: since ?? null };
  return null;
}

export const sinceOf = (cursor: SyncCursor | null): ReadSince =>
  decodeCursor(cursor)?.since ?? null;

export function readingFrom(cursor: SyncCursor | null, since: ReadSince): SyncCursor {
  const position = decodeCursor(cursor);
  if (position === null)
    // A position that cannot be read starts over and reads everything.
    return (
      cursor ??
      encodeCursor({
        kind: "backfill",
        startHistoryId: "",
        pageToken: "",
        since,
        after: since,
        before: null,
      })
    );
  const target = furthestBack(position.since, since);
  if (target === position.since) return encodeCursor(position);
  // A walk in hand ends first, then lists what is older.
  if (position.kind === "backfill") return encodeCursor({ ...position, since: target });
  return encodeCursor({
    kind: "backfill",
    startHistoryId: position.historyId,
    pageToken: "",
    since: target,
    after: target,
    before: position.since,
  });
}

const seconds = (date: string): number => Math.floor(Date.parse(date) / 1000);

/** The `q` that lists the mail from `after` up to, not including, `before`. */
export function dateQuery(
  after: ReadSince,
  before: ReadSince,
): { q: string } | Record<never, never> {
  const terms = [
    // `after:` leaves out its own second.
    ...(after === null ? [] : [`after:${seconds(after) - 1}`]),
    ...(before === null ? [] : [`before:${seconds(before)}`]),
  ];
  return terms.length === 0 ? {} : { q: terms.join(" ") };
}
