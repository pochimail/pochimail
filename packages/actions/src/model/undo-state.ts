import type { MessageId } from "@pochimail/kernel/ids";
import type { ActionId } from "../ids.ts";
import type { ActionLog } from "./action.ts";

export interface StillChanged {
  readonly entry: ActionLog;
  readonly messageIds: readonly MessageId[];
}

export function stillChanged(entries: readonly ActionLog[]): StillChanged[] {
  const emailOf = (actionId: ActionId, id: MessageId) => JSON.stringify([actionId, id]);
  const restored = new Set(
    entries
      .filter((e) => e.outcome === "undone")
      .flatMap((e) => e.command.messageIds.map((id) => emailOf(e.actionId, id))),
  );
  return entries
    .filter((e) => e.outcome === "applied" && (e.irreversible || e.inverse !== null))
    .map((entry) => ({
      entry,
      messageIds: entry.command.messageIds.filter(
        (id) => !restored.has(emailOf(entry.actionId, id)),
      ),
    }))
    .filter((part) => part.messageIds.length > 0);
}
