import type { Account } from "@pochimail/accounts/model/account";
import type { ActionLog } from "@pochimail/actions/model/action";
import { isAutomaticBatch } from "@pochimail/actions/policies/accepted-senders";
import { ResolvePendingActions } from "@pochimail/actions/use-cases/resolve-pending-actions";
import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { senderKey } from "#shared/settings.ts";
import { accountsOfEntries } from "#worker/common/account-of-entry.ts";
import { errorName } from "#worker/common/error-name.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";

export interface PendingActionsDeps {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly logger: Logger;
  readonly uow: WorkflowUnitOfWork;
  readonly providerFor: (account: Account) => MailProvider;
  readonly settings: Pick<ManageSettings, "get">;
}

export async function resolvePendingActions(adapters: PendingActionsDeps): Promise<void> {
  await replayPendingActions(adapters);
}

async function isStopped(
  { uow, workspaceId, settings }: PendingActionsDeps,
  { batchId, command, at }: ActionLog,
): AsyncResult<boolean, StorageError> {
  const [messageId] = command.messageIds;
  if (command.kind !== "archive" || !isAutomaticBatch(batchId ?? "") || messageId === undefined)
    return ok(false);
  const message = await uow.reads.messages.get(workspaceId, messageId);
  if (!message.ok)
    return message.error.code === "storage.not_found" ? ok(true) : err(message.error);
  const read = await settings.get(workspaceId);
  if (!read.ok) return read;
  const { accountId, senderHash } = message.value;
  const sender = read.value.senders.find(
    (each) => senderKey(each) === senderKey({ accountId, senderHash }),
  );
  return ok(sender === undefined || Date.parse(at) < Date.parse(sender.since));
}

export async function replayPendingActions(
  adapters: PendingActionsDeps,
): Promise<{ readonly settled: number; readonly deferred: number } | undefined> {
  const { uow, workspaceId } = adapters;
  const resolver = new ResolvePendingActions({
    uow,
    clock: adapters.clock,
    isWithdrawn: (entry) => isStopped(adapters, entry),
    ids: { next: (prefix) => `${prefix}_${crypto.randomUUID()}` },
    providerFor: async (entry: ActionLog) => {
      const [account] = await accountsOfEntries(uow, workspaceId, [entry]);
      if (account === undefined) return err(new NotFound("Message"));
      try {
        return ok(adapters.providerFor(account));
      } catch (cause) {
        return err(new StorageError("No provider for the account", { cause }));
      }
    },
  });
  try {
    const boot = await uow.reads.actionLog.lastSeq(workspaceId);
    if (!boot.ok) {
      adapters.logger.error("pending actions not resolved", { code: boot.error.code });
      return undefined;
    }
    const report = await resolver.execute(workspaceId, boot.value, new AbortController().signal);
    if (report.ok) return report.value;
    adapters.logger.error("pending actions not resolved", { code: report.error.code });
  } catch (cause) {
    adapters.logger.error(`pending actions not resolved (${errorName(cause)})`, {
      code: "storage.failed",
    });
  }
  return undefined;
}
