import type { MailboxFacts } from "@pochimail/cleanup/ports/mailbox-facts";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Message } from "@pochimail/mailbox/model/message";
import { type Data, key } from "../in-memory-store-data.ts";

export function latestTrashEffect(d: Data, ws: string): Map<string, boolean> {
  const trashed = new Map<string, boolean>();
  for (const l of d.actionLog.values()) {
    if (l.workspaceId !== ws || (l.outcome !== "applied" && l.outcome !== "undone")) continue;
    if (l.command.kind === "trash" || l.command.kind === "untrash")
      for (const id of l.command.messageIds) trashed.set(id, l.command.kind === "trash");
  }
  return trashed;
}

export function handledTest(d: Data, ws: string): (m: Message) => boolean {
  const trashed = latestTrashEffect(d, ws);
  return (m) => m.archived === true || trashed.get(m.id) === true;
}

export function handledOver(data: () => Data): Pick<MailboxFacts, "handledAmong"> {
  return {
    handledAmong: async (ws, ids) => {
      const d = data();
      const handled = handledTest(d, ws);
      return ok(
        ids.filter((id) => {
          const m = d.messages.get(key(ws, id));
          return m !== undefined && handled(m);
        }) as MessageId[],
      );
    },
  };
}
