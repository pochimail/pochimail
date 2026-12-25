import { MessageId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";

export interface ActionSender {
  readonly accountId: string;
  readonly senderKey: string;
}

export const senderId = ({ accountId, senderKey }: ActionSender): string =>
  JSON.stringify([accountId, senderKey]);

export async function sendersOf(
  uow: WorkflowUnitOfWork,
  workspaceId: WorkspaceId,
  messageIds: Iterable<string>,
): Promise<Map<MessageId, ActionSender>> {
  const senders = new Map<MessageId, ActionSender>();
  for (const raw of new Set(messageIds)) {
    const id = MessageId(raw);
    if (!id.ok) continue;
    const message = await uow.reads.messages.get(workspaceId, id.value);
    if (!message.ok) continue;
    const { accountId, senderHash } = message.value;
    senders.set(id.value, { accountId, senderKey: senderHash });
  }
  return senders;
}
