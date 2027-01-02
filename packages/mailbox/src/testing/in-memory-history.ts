import { ok } from "@pochimail/kernel/result";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";
import type { IncomingMessage } from "../model/message.ts";
import type { MailHistory, ReadSince } from "../ports/mail-history.ts";
import type { MailReader, SyncCursor } from "../ports/mail-reader.ts";

const positionSchema = z.object({
  // Absent from a position saved before a date could be chosen.
  since: z.string().nullable().default(null),
  read: z.array(messageIdSchema),
});

const positionOf = (cursor: SyncCursor | null) =>
  cursor === null ? { since: null, read: [] } : positionSchema.parse(JSON.parse(cursor.token));

const cursorOf = (position: z.infer<typeof positionSchema>): SyncCursor => ({
  scope: "inbox",
  token: JSON.stringify(position),
});

const within = (message: IncomingMessage, since: ReadSince) =>
  since === null || message.receivedAt >= since;

const earlier = (a: ReadSince, b: ReadSince): ReadSince => {
  if (a === null || b === null) return null;
  return a < b ? a : b;
};

/** A mailbox that reads and counts in pages, newest first. */
export function createInMemoryHistory(pageSize = 2) {
  const mailbox: IncomingMessage[] = [];
  let requests = 0;

  const provider: MailHistory<never> & Pick<MailReader<never>, "sync"> = {
    sinceOf: (cursor) => positionOf(cursor).since,
    readingFrom: (cursor, since) =>
      cursorOf({
        since: cursor === null ? since : earlier(positionOf(cursor).since, since),
        read: positionOf(cursor).read,
      }),
    async sync(cursor) {
      const { since, read } = positionOf(cursor);
      const left = mailbox
        .filter((m) => within(m, since) && !read.includes(m.id))
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      const messages = left.slice(0, pageSize);
      return ok({
        messages,
        nextCursor: cursorOf({ since, read: [...read, ...messages.map((m) => m.id)] }),
        hasMore: left.length > messages.length,
        restarted: false,
      });
    },
    async countSince(since, page) {
      requests += 1;
      const upTo = Number(page ?? 0) + pageSize;
      const done = upTo >= mailbox.length;
      const newest = [...mailbox].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      const counted = newest.slice(0, upTo);
      return ok({
        // Newest first, so a date is settled once the walk has passed it.
        depths: since.map((date) => ({
          found: counted.filter((m) => within(m, date)).length,
          final: done || !counted.every((m) => within(m, date)),
        })),
        perMinute: 2,
        next: done ? null : String(upTo),
      });
    },
  };

  return {
    provider,
    legacyCursor: { scope: "inbox", token: JSON.stringify({ read: [] }) },
    deliver: (...messages: IncomingMessage[]) => void mailbox.push(...messages),
    countRequests: () => requests,
  };
}
