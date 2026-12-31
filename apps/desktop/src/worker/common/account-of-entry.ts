import type { Account } from "@pochimail/accounts/model/account";
import type { ActionLog } from "@pochimail/actions/model/action";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { sendersOf } from "./action-senders.ts";
import { unwrapOrThrow } from "./unwrap-or-throw.ts";

/** The account each entry acted on, told by its first message. */
export async function accountsOfEntries(
  uow: WorkflowUnitOfWork,
  workspaceId: WorkspaceId,
  entries: readonly ActionLog[],
): Promise<(Account | undefined)[]> {
  const senders = await sendersOf(
    uow,
    workspaceId,
    entries.flatMap((entry) => entry.command.messageIds.slice(0, 1)),
  );
  const accounts = unwrapOrThrow(await uow.reads.accounts.list(workspaceId));
  return entries.map((entry) => {
    const [first] = entry.command.messageIds;
    const found = first === undefined ? undefined : senders.get(first);
    return accounts.find((account) => account.id === found?.accountId);
  });
}
