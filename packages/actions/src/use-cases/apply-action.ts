import type { Clock } from "@pochimail/kernel/clock";
import type { CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type DomainError, Offline } from "@pochimail/kernel/errors";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import { unwrap } from "@pochimail/kernel/result";
import type { PolicyDenialReason, PolicyDenied } from "../errors.ts";
import type { ActionId, ActionLogId } from "../ids.ts";
import { ActionLogId as makeLogId } from "../ids.ts";
import type { Action, ActionLog } from "../model/action.ts";
import { type AuthorizationContext, authorize } from "../policies/authorize.ts";
import { type MailCommands, PartiallyApplied } from "../ports/mail-commands.ts";
import type { ActionsUnitOfWork } from "../ports/unit-of-work.ts";
import { RecordEntry } from "./record-entry.ts";
import { reversibility, settleProviderResult } from "./settle-provider-result.ts";

interface ApplyActionDeps {
  readonly uow: ActionsUnitOfWork;
  readonly provider: MailCommands;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export interface ApplyActionItem {
  readonly action: Action;
  readonly authorization: Omit<AuthorizationContext, "workspaceId">;
}

interface ApplyActionRequest {
  readonly batchId?: string;
  readonly items: readonly ApplyActionItem[];
}

export type ApplyOutcome =
  | { readonly status: "applied"; readonly actionId: ActionId; readonly logId: ActionLogId }
  | { readonly status: "already-applied"; readonly actionId: ActionId; readonly logId: ActionLogId }
  | { readonly status: "queued"; readonly actionId: ActionId; readonly logId: ActionLogId }
  | {
      readonly status: "refused";
      readonly actionId: ActionId;
      readonly logId?: ActionLogId;
      readonly reason: PolicyDenialReason;
    }
  | {
      readonly status: "failed";
      readonly actionId: ActionId;
      readonly logId?: ActionLogId;
      readonly error: DomainError;
    };

interface ApplyActionReport {
  readonly outcomes: readonly ApplyOutcome[];
  readonly cancelled: boolean;
}

export class ApplyAction {
  private readonly inFlight = new Map<string, Promise<ApplyOutcome | "cancelled">>();

  constructor(private readonly deps: ApplyActionDeps) {}

  async execute(request: ApplyActionRequest, signal: CancelSignal): Promise<ApplyActionReport> {
    const outcomes: ApplyOutcome[] = [];
    for (const item of request.items) {
      const key = `${item.action.workspaceId}\u0000${item.action.idempotencyKey}`;
      let attempt = this.inFlight.get(key);
      if (!attempt) {
        attempt = this.applyOne(item, request.batchId, signal).finally(() =>
          this.inFlight.delete(key),
        );
        this.inFlight.set(key, attempt);
      }
      const outcome = await attempt;
      if (outcome === "cancelled") return { outcomes, cancelled: true };
      outcomes.push(outcome);
    }
    return { outcomes, cancelled: false };
  }

  /** A failed write leaves the action not cancellable, which is the safe side. */
  private async noteUnsent({ workspaceId, idempotencyKey }: ActionLog, error: DomainError) {
    if (error instanceof Offline && error.unsent)
      await this.deps.uow.run((tx) =>
        tx.repositories.actionLog.setUnsent(workspaceId, idempotencyKey, true),
      );
  }

  private async applyOne(
    { action, authorization }: ApplyActionItem,
    batchId: string | undefined,
    signal: CancelSignal,
  ): Promise<ApplyOutcome | "cancelled"> {
    const { uow, provider, clock, ids } = this.deps;
    const record = new RecordEntry({ uow });
    const ws = action.workspaceId;
    const actionId = action.id;
    const failed = (error: DomainError, logId?: ActionLogId): ApplyOutcome =>
      logId === undefined
        ? { status: "failed", actionId, error }
        : { status: "failed", actionId, logId, error };

    const prior = await uow.reads.actionLog.listForKey(ws, action.idempotencyKey);
    if (!prior.ok) return failed(prior.error);
    const done = prior.value.find((e) => e.outcome === "applied" || e.outcome === "undone");
    if (done) return { status: "already-applied", actionId: done.actionId, logId: done.id };
    const last = prior.value.at(-1);
    if (last?.outcome === "pending")
      return { status: "queued", actionId: last.actionId, logId: last.id };

    const base = () => ({
      schemaVersion: 1 as const,
      id: unwrap(makeLogId(ids.next("log"))),
      workspaceId: ws,
      actionId,
      idempotencyKey: action.idempotencyKey,
      ...(batchId === undefined ? {} : { batchId }),
      at: clock.now().toISOString(),
    });

    const decision = authorize(action.command, { ...authorization, workspaceId: ws });
    if (!decision.ok) {
      const denied: PolicyDenied = decision.error;
      const entry: ActionLog = {
        ...base(),
        outcome: "refused",
        command: action.command,
        inverse: null,
        irreversible: false,
        errorCode: denied.code,
        denialReason: denied.reason,
      };
      const saved = await record.execute({ entry, type: "ActionFailed", errorCode: denied.code });
      return saved.ok
        ? { status: "refused", actionId, logId: entry.id, reason: denied.reason }
        : failed(saved.error);
    }

    if (signal.aborted) return "cancelled";
    const pending: ActionLog = {
      ...base(),
      outcome: "pending",
      command: action.command,
      ...reversibility(action.command),
    };
    const written = await uow.run(async (tx) => {
      // What an earlier attempt under this key knew does not apply to the request about to be made.
      const cleared = await tx.repositories.actionLog.setUnsent(ws, action.idempotencyKey, false);
      return cleared.ok ? tx.repositories.actionLog.append(pending) : cleared;
    }, signal);
    if (!written.ok)
      return written.error instanceof Cancelled ? "cancelled" : failed(written.error);

    const result = await provider.applyCommands([action.command], signal);
    if (
      !result.ok &&
      !(result.error instanceof PartiallyApplied) &&
      result.error.code === "provider.offline" &&
      action.command.kind !== "unsubscribe"
    ) {
      await this.noteUnsent(pending, result.error);
      return { status: "queued", actionId, logId: pending.id };
    }
    const settled = await settleProviderResult({
      record,
      base,
      command: action.command,
      result,
      closeCancelled: true,
    });
    if (settled.status === "cancelled") return "cancelled";
    if (settled.status === "applied") return { status: "applied", actionId, logId: settled.logId };
    return failed(settled.error, settled.logId);
  }
}
