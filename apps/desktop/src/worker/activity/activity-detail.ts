import { ActionId } from "@pochimail/actions/ids";
import type { ActionLog } from "@pochimail/actions/model/action";
import { stillChanged } from "@pochimail/actions/model/undo-state";
import { InvalidStateError } from "@pochimail/kernel/errors";
import { AccountId, type MessageId, type WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { ACTIVITY_PAGE_SIZE } from "#shared/ipc/cleanup-contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { type ActionSender, senderId, sendersOf } from "#worker/common/action-senders.ts";

interface Tally extends ActionSender {
  readonly messageId: MessageId;
  readonly moved: Set<MessageId>;
  readonly changed: Set<MessageId>;
  readonly unsubscribed: Set<MessageId>;
}

async function tallies(
  uow: WorkflowUnitOfWork,
  workspaceId: WorkspaceId,
  logs: readonly ActionLog[],
): Promise<Tally[]> {
  const applied = logs.filter((row) => row.outcome === "applied");
  const senders = await sendersOf(
    uow,
    workspaceId,
    applied.flatMap((row) => row.command.messageIds),
  );
  const changed = new Set(stillChanged(logs).flatMap((part) => part.messageIds));
  const bySender = new Map<string, Tally>();
  for (const row of applied) {
    for (const id of row.command.messageIds) {
      const sender = senders.get(id);
      if (sender === undefined) continue;
      const tally = bySender.get(senderId(sender)) ?? {
        ...sender,
        messageId: id,
        moved: new Set(),
        changed: new Set(),
        unsubscribed: new Set(),
      };
      bySender.set(senderId(sender), tally);
      if (row.irreversible) tally.unsubscribed.add(id);
      else {
        tally.moved.add(id);
        if (changed.has(id)) tally.changed.add(id);
      }
    }
  }
  return [...bySender.values()];
}

const sizeOf = (tally: Tally): number => tally.moved.size || tally.unsubscribed.size;

const undoOf = ({ moved, changed }: Tally) => {
  if (moved.size === 0) return "irreversible" as const;
  return changed.size > 0 ? ("available" as const) : ("unavailable" as const);
};

async function rankedTallies(
  uow: WorkflowUnitOfWork,
  workspaceId: WorkspaceId,
  logs: readonly ActionLog[],
  scope: readonly string[] | undefined,
): Promise<Tally[]> {
  return (await tallies(uow, workspaceId, logs))
    .filter((tally) => scope === undefined || scope.includes(tally.accountId))
    .sort((a, b) => sizeOf(b) - sizeOf(a) || senderId(a).localeCompare(senderId(b)));
}

async function domainsOf(
  uow: WorkflowUnitOfWork,
  workspaceId: WorkspaceId,
  page: readonly Tally[],
): Promise<Map<string, string>> {
  const domains = new Map<string, string>();
  for (const accountId of new Set(page.map((tally) => tally.accountId))) {
    const hashes = page.filter((t) => t.accountId === accountId).map((t) => t.senderKey);
    const found = unwrap(
      await uow.reads.senderDomains.of(workspaceId, unwrap(AccountId(accountId)), hashes),
    );
    for (const [senderKey, domain] of found)
      domains.set(senderId({ accountId, senderKey }), domain);
  }
  return domains;
}

export async function senderPreview(
  uow: WorkflowUnitOfWork,
  workspaceId: WorkspaceId,
  logs: readonly ActionLog[],
  scope: readonly string[] | undefined,
  shown: number,
) {
  const all = await rankedTallies(uow, workspaceId, logs, scope);
  const first = all.slice(0, shown);
  const domains = await domainsOf(uow, workspaceId, first);
  return {
    total: all.length,
    first: first.map((tally) => ({
      accountId: tally.accountId,
      messageId: tally.messageId,
      domain: domains.get(senderId(tally)) ?? null,
    })),
  };
}

export function createActivityDetail({
  workspaceId,
  uow,
}: {
  readonly workspaceId: WorkspaceId;
  readonly uow: WorkflowUnitOfWork;
}): NonNullable<Handlers["procedures"]["activity.detail"]> {
  return async (input) => {
    const logs = unwrap(
      "batchId" in input
        ? await uow.reads.actionLog.listForBatch(workspaceId, input.batchId)
        : await uow.reads.actionLog.listForAction(workspaceId, unwrap(ActionId(input.actionId))),
    );
    const all = await rankedTallies(uow, workspaceId, logs, input.accountIds);
    const start = input.cursor === undefined ? 0 : Number.parseInt(input.cursor, 10);
    if (!Number.isInteger(start) || start < 0) throw new InvalidStateError("Bad cursor");
    const end = start + (input.limit ?? ACTIVITY_PAGE_SIZE);
    const page = all.slice(start, end);
    const domains = await domainsOf(uow, workspaceId, page);
    return {
      senders: page.map((tally) => ({
        accountId: tally.accountId,
        senderKey: tally.senderKey,
        messageId: tally.messageId,
        domain: domains.get(senderId(tally)) ?? null,
        emails: sizeOf(tally),
        undone: tally.moved.size - tally.changed.size,
        unsubscribed: tally.unsubscribed.size > 0,
        undo: undoOf(tally),
      })),
      nextCursor: end < all.length ? String(end) : null,
    };
  };
}
