import { ActionId, ActionLogId } from "@pochimail/actions/ids";
import type { ActionLog, Command } from "@pochimail/actions/model/action";
import type { MailCommands } from "@pochimail/actions/ports/mail-commands";
import { RecordEntry } from "@pochimail/actions/use-cases/record-entry";
import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import { type Cancelled, ProviderFailed, type StorageError } from "@pochimail/kernel/errors";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";

/**
 * Logs a Tidy that already ran as an applied action with its inverse, so Activity lists it and Undo reverses it. The
 * run id travels as the command's label; the files themselves stay on disk and in the document store (ADR 0014).
 */
export async function recordTidy(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: WorkflowUnitOfWork;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly run: string;
  readonly messageIds: readonly MessageId[];
}): AsyncResult<void, StorageError | Cancelled> {
  const messageIds = [...new Set(deps.messageIds)];
  if (messageIds.length === 0) return ok(undefined);
  const command = (kind: Command["kind"]): Command => ({ kind, messageIds, label: deps.run });
  const entry: ActionLog = {
    schemaVersion: 1,
    id: unwrap(ActionLogId(deps.ids.next("log"))),
    workspaceId: deps.workspaceId,
    actionId: unwrap(ActionId(deps.ids.next("act"))),
    idempotencyKey: `tidy:${deps.run}`,
    outcome: "applied",
    command: command("tidy-documents"),
    inverse: command("untidy-documents"),
    irreversible: false,
    at: deps.clock.now().toISOString(),
  };
  return new RecordEntry({ uow: deps.uow }).execute({ entry, type: "ActionApplied" });
}

/** Undo reaches a file move through the same door as every action: the command carries the run to put back. */
export function withTidyUndo(
  provider: MailCommands,
  untidy: (run: string) => Promise<boolean>,
): MailCommands {
  return {
    capabilities: provider.capabilities,
    async applyCommands(commands, signal) {
      const applied = [];
      for (const command of commands) {
        if (command.kind !== "untidy-documents") {
          const rest = await provider.applyCommands([command], signal);
          if (!rest.ok) return rest;
          applied.push(...rest.value);
        } else if (command.label !== undefined && (await untidy(command.label))) {
          applied.push({ command, inverse: null });
        } else {
          return err(new ProviderFailed("The files could not be put back"));
        }
      }
      return ok(applied);
    },
  };
}
