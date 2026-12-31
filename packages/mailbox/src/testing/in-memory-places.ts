import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Message } from "../model/message.ts";
import type { MailboxUnitOfWork } from "../ports/unit-of-work.ts";

type Writes = Pick<
  Parameters<Parameters<MailboxUnitOfWork["run"]>[0]>[0]["repositories"]["messages"],
  "markTrashed" | "applyMailboxState"
>;

/** Where mail is, for the in-memory message store. */
export function placeWrites(messages: () => Map<string, Message>): Writes {
  const ofAccount = (ws: string, accountId: string) =>
    [...messages()].filter(([, m]) => m.workspaceId === ws && m.accountId === accountId);
  return {
    markTrashed: async (ws, accountId, ids) => {
      for (const [key, m] of ofAccount(ws, accountId))
        if (ids.includes(m.id)) messages().set(key, { ...m, trashed: true });
      return ok(undefined);
    },
    applyMailboxState: async (ws, accountId, places, restorable) => {
      const unlisted: MessageId[] = [];
      for (const [key, m] of ofAccount(ws, accountId)) {
        const inbox = places.inbox.includes(m.id);
        if (inbox || places.kept.includes(m.id))
          messages().set(key, {
            ...m,
            outOfInbox: !inbox,
            trashed: !restorable.includes(m.id) && (m.trashed ?? false),
          });
        else if (places.trash.includes(m.id)) messages().set(key, { ...m, trashed: true });
        else if (!m.trashed) unlisted.push(m.id);
      }
      return ok(unlisted);
    },
  };
}
