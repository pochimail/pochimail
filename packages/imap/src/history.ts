import { furthestBack } from "@pochimail/mailbox/policies/read-depth";
import type { ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { decodeCursor, encodeCursor } from "./cursor.ts";
import { imapId } from "./mapping.ts";

export const sinceOf = (cursor: SyncCursor | null): ReadSince =>
  decodeCursor(cursor)?.readSince ?? null;

export function readingFrom(cursor: SyncCursor | null, since: ReadSince): SyncCursor {
  const position = decodeCursor(cursor);
  // A position that cannot be read starts over and reads everything.
  if (position === null) return cursor ?? encodeCursor({ readSince: since });
  const had = position.readSince ?? null;
  const target = furthestBack(had, since);
  if (target === had) return encodeCursor(position);
  const walked = [
    ...(position.uidValidity === undefined ? [] : [imapId("INBOX")]),
    ...Object.keys(position.read ?? {}),
  ];
  const before = position.back?.before ?? (had as string);
  return encodeCursor({
    ...position,
    readSince: target,
    ...(walked.length === 0 ? {} : { back: { before, left: walked.map((key) => ({ key })) } }),
  });
}
