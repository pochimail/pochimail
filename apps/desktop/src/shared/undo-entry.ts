import { UNDO_SENDERS_MAX } from "#shared/ipc/cleanup-contract.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

type ActivityEntry = OutputOf<"activity.list">["entries"][number];
type Sender = OutputOf<"activity.detail">["senders"][number];
type ActivityTarget = { readonly batchId: string } | { readonly actionId: string };
type Undone = OutputOf<"cleanup.undo">;

/** What an Activity row stands for: a move of many emails, or one action. */
export const activityTarget = (entry: {
  readonly actionId: string;
  readonly batchId?: string | undefined;
}): ActivityTarget =>
  entry.batchId === undefined ? { actionId: entry.actionId } : { batchId: entry.batchId };

export const activityDetailPage = (
  client: RpcClient,
  target: ActivityTarget,
  account: string | undefined,
  cursor: string | undefined,
) =>
  client.call("activity.detail", {
    ...target,
    ...(account === undefined ? {} : { accountIds: [account] }),
    ...(cursor === undefined ? {} : { cursor }),
  });

export const senderKeyOf = ({ accountId, senderKey }: Sender): string =>
  JSON.stringify([accountId, senderKey]);

async function pickedSenders(
  client: RpcClient,
  entry: ActivityEntry,
  account: string | undefined,
  skipped: ReadonlySet<string>,
) {
  const picked: { accountId: string; senderKey: string }[] = [];
  let cursor: string | undefined;
  do {
    const page = await activityDetailPage(client, activityTarget(entry), account, cursor);
    for (const sender of page.senders)
      if (sender.undo === "available" && !skipped.has(senderKeyOf(sender)))
        picked.push({ accountId: sender.accountId, senderKey: sender.senderKey });
    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined);
  return picked;
}

const add = (a: Undone, b: Undone): Undone => ({
  undone: a.undone + b.undone,
  alreadyUndone: a.alreadyUndone + b.alreadyUndone,
  irreversible: a.irreversible + b.irreversible,
  notApplied: a.notApplied + b.notApplied,
  failed: a.failed + b.failed,
  emailsUndone: a.emailsUndone + b.emailsUndone,
  emailsRemaining: a.emailsRemaining + b.emailsRemaining,
});

/** Undoes a row: all of it, or every sender except the skipped ones. */
export async function undoEntry(
  client: RpcClient,
  entry: ActivityEntry,
  account: string | undefined,
  skipped: ReadonlySet<string> | undefined,
): Promise<Undone> {
  const target =
    entry.batchId === undefined
      ? { actionId: entry.actionId }
      : { batchId: entry.batchId, ...(account === undefined ? {} : { accountIds: [account] }) };
  if (skipped === undefined || skipped.size === 0) return client.call("cleanup.undo", target);
  const senders = await pickedSenders(client, entry, account, skipped);
  let total: Undone | undefined;
  for (let from = 0; from < senders.length; from += UNDO_SENDERS_MAX) {
    const result = await client.call("cleanup.undo", {
      ...target,
      senders: senders.slice(from, from + UNDO_SENDERS_MAX),
    });
    total = total === undefined ? result : add(total, result);
  }
  if (total === undefined) throw new Error("No sender picked");
  return total;
}
