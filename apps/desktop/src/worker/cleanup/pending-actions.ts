import type { Account } from "@pochimail/accounts/model/account";
import type { ActionLog } from "@pochimail/actions/model/action";
import { ResolvePendingActions } from "@pochimail/actions/use-cases/resolve-pending-actions";
import type { Clock } from "@pochimail/kernel/clock";
import { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { accountOfEntry } from "#worker/common/account-of-entry.ts";
import { errorName } from "#worker/common/error-name.ts";

/** The slice of the worker's adapters recovery needs. */
export interface PendingActionsDeps {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly logger: Logger;
  readonly uow: WorkflowUnitOfWork;
  readonly providerFor: (account: Account) => MailProvider;
}

/**
 * Run at start: settles the actions a crash left `pending`, so each shows in Activity and can be
 * undone. Only entries written before the start are touched, so an action running while recovery is
 * still going is never replayed. The entry's provider is the one of the account that owns its messages.
 * Never rejects: a failure is logged and the entries stay pending for the next start.
 */
export async function resolvePendingActions(adapters: PendingActionsDeps): Promise<void> {
  await replayPendingActions(adapters);
}

/** One recovery pass over what is `pending` now; the report says how many entries settled and how many wait for a provider. */
export async function replayPendingActions(
  adapters: PendingActionsDeps,
): Promise<{ readonly settled: number; readonly deferred: number } | undefined> {
  const { uow, workspaceId } = adapters;
  const resolver = new ResolvePendingActions({
    uow,
    clock: adapters.clock,
    ids: { next: (prefix) => `${prefix}_${crypto.randomUUID()}` },
    providerFor: async (entry: ActionLog) => {
      const account = await accountOfEntry(uow, workspaceId, entry);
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
