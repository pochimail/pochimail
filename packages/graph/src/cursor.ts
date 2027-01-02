import { furthestBack } from "@pochimail/mailbox/policies/read-depth";
import type { ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";
import { GRAPH_ROOT } from "./api.ts";

const GRAPH_CURSOR_SCOPE = "inbox";

/** A stored link is followed with the access token, so it may only point at Graph. */
export const linkSchema = z.string().startsWith(`${GRAPH_ROOT}/`);

// Raised when stored mail has to be read once more; 2 added sizes.
const VERSION = 2;

const positionSchema = z.object({
  version: z.literal(VERSION),
  /** The delta link of each folder already walked. */
  links: z.record(z.string(), linkSchema),
  /** The folders still to read in this round, the current one first. */
  queue: z.array(z.string()),
  /** The next page of the current folder. */
  next: linkSchema.nullable(),
  /** The oldest mail read; absent or null for all of it. */
  since: z.string().nullable().default(null),
  /** Folders walked again for the mail older than what was read before, the current one first. */
  back: z
    .object({ before: z.string(), queue: z.array(z.string()), next: linkSchema.nullable() })
    .optional(),
});
export type GraphPosition = Omit<z.infer<typeof positionSchema>, "version">;

export const encodeCursor = (position: GraphPosition): SyncCursor => ({
  scope: GRAPH_CURSOR_SCOPE,
  token: JSON.stringify({ version: VERSION, ...position }),
});

export const sinceOf = (cursor: SyncCursor | null): ReadSince =>
  decodeCursor(cursor)?.since ?? null;

export function readingFrom(cursor: SyncCursor | null, since: ReadSince): SyncCursor {
  const position = decodeCursor(cursor);
  if (position === null)
    // A position that cannot be read starts over and reads everything.
    return cursor ?? encodeCursor({ links: {}, queue: [], next: null, since });
  const target = furthestBack(position.since, since);
  if (target === position.since) return encodeCursor(position);
  // Walked folders, whole or in part, have mail behind them that was passed over.
  const [current] = position.queue;
  const partly = position.next === null || current === undefined ? [] : [current];
  const walked = [...new Set([...Object.keys(position.links), ...partly])];
  const before = position.back?.before ?? (position.since as string);
  return encodeCursor({
    ...position,
    since: target,
    ...(walked.length === 0 ? {} : { back: { before, queue: walked, next: null } }),
  });
}

export function decodeCursor(cursor: SyncCursor | null): GraphPosition | null {
  if (cursor === null) return null;
  try {
    return positionSchema.safeParse(JSON.parse(cursor.token)).data ?? null;
  } catch {
    return null;
  }
}
