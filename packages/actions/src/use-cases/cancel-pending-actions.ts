import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { actionEvent } from "../events.ts";
import { type ActionId, ActionLogId as makeLogId } from "../ids.ts";
import type { ActionLog } from "../model/action.ts";
import type { ActionsUnitOfWork } from "../ports/unit-of-work.ts";

interface CancelPendingActionsDeps {
  readonly uow: ActionsUnitOfWork;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

type CancelTarget = { readonly workspaceId: WorkspaceId } & (
  | { readonly actionId: ActionId }
  | { readonly batchId: string }
);

interface CancelReport {
  /** Emails that will not be moved. */
  readonly cancelled: number;
  /** Emails left pending because the provider may already have the request. */
  readonly kept: number;
}

export class CancelPendingActions {
  constructor(private readonly deps: CancelPendingActionsDeps) {}

  async execute(target: CancelTarget): AsyncResult<CancelReport, StorageError | Cancelled> {
    const { actionLog } = this.deps.uow.reads;
    const logs =
      "actionId" in target
        ? await actionLog.listForAction(target.workspaceId, target.actionId)
        : await actionLog.listForBatch(target.workspaceId, target.batchId);
    if (!logs.ok) return logs;
    const report = { cancelled: 0, kept: 0 };
    for (const entry of logs.value.filter((row) => row.outcome === "pending")) {
      const outcome = await this.cancel(entry);
      if (!outcome.ok) return outcome;
      if (outcome.value !== "resolved") report[outcome.value] += entry.command.messageIds.length;
    }
    return ok(report);
  }

  private cancel(entry: ActionLog) {
    const { uow, clock, ids } = this.deps;
    const { workspaceId: ws, idempotencyKey: key } = entry;
    // One transaction, so a replay cannot take the entry between the check and the cancellation.
    return uow.run(async (tx) => {
      const { actionLog } = tx.repositories;
      const rows = await actionLog.listForKey(ws, key);
      if (!rows.ok) return rows;
      if (rows.value.at(-1)?.outcome !== "pending") return ok("resolved" as const);
      const unsent = await actionLog.isUnsent(ws, key);
      if (!unsent.ok) return unsent;
      if (!unsent.value) return ok("kept" as const);
      const closed: ActionLog = {
        ...entry,
        id: unwrap(makeLogId(ids.next("log"))),
        at: clock.now().toISOString(),
        outcome: "failed",
        inverse: null,
        irreversible: false,
        errorCode: "operation.cancelled",
      };
      const appended = await actionLog.append(closed);
      if (!appended.ok) return appended;
      const cleared = await actionLog.setUnsent(ws, key, false);
      if (!cleared.ok) return cleared;
      const published = await tx.events.append([
        actionEvent("ActionFailed", closed, "operation.cancelled"),
      ]);
      return published.ok ? ok("cancelled" as const) : published;
    });
  }
}
