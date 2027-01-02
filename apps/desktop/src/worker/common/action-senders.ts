import { MessageId, type WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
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
  const ids = [...new Set(messageIds)].flatMap((raw) => {
    const id = MessageId(raw);
    return id.ok ? [id.value] : [];
  });
  const found = unwrap(await uow.reads.messages.listSenderKeys(workspaceId, ids));
  return new Map(
    found.map(({ id, accountId, senderHash }) => [id, { accountId, senderKey: senderHash }]),
  );
}
