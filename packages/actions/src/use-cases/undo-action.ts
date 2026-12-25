import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, type DomainError, type StorageError } from "@pochimail/kernel/errors";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type ActionId, ActionLogId as makeLogId } from "../ids.ts";
import { type ActionLog, type Command, inverseOf } from "../model/action.ts";
import { type StillChanged, stillChanged } from "../model/undo-state.ts";
import {
  type MailCommands,
  type MailProviderError,
  PartiallyApplied,
} from "../ports/mail-commands.ts";
import type { ActionsUnitOfWork } from "../ports/unit-of-work.ts";
import { RecordEntry } from "./record-entry.ts";

export interface UndoActionDeps {
  readonly uow: ActionsUnitOfWork;
  readonly provider: MailCommands;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export type UndoTarget = (
  | { readonly workspaceId: WorkspaceId; readonly actionId: ActionId }
  | { readonly workspaceId: WorkspaceId; readonly batchId: string }
) & { readonly messageIds?: ReadonlySet<MessageId> };

export type UndoOutcome =
  | { readonly status: "undone"; readonly actionId: ActionId }
  | { readonly status: "already-undone"; readonly actionId: ActionId }
  | { readonly status: "irreversible"; readonly actionId: ActionId }
  | { readonly status: "not-applied"; readonly actionId: ActionId }
  | { readonly status: "failed"; readonly actionId: ActionId; readonly error: DomainError };

export interface UndoReport {
  readonly outcomes: readonly UndoOutcome[];
  readonly cancelled: boolean;
}

export class UndoAction {
  constructor(private readonly deps: UndoActionDeps) {}

  async execute(target: UndoTarget, signal: CancelSignal): AsyncResult<UndoReport, StorageError> {
    const { uow } = this.deps;
    const ws = target.workspaceId;
    const logs =
      "actionId" in target
        ? await uow.reads.actionLog.listForAction(ws, target.actionId)
        : await uow.reads.actionLog.listForBatch(ws, target.batchId);
    if (!logs.ok) return logs;

    const byAction = new Map<ActionId, ActionLog[]>();
    for (const entry of logs.value) {
      byAction.set(entry.actionId, [...(byAction.get(entry.actionId) ?? []), entry]);
    }

    const outcomes: UndoOutcome[] = [];
    for (const [actionId, entries] of [...byAction].reverse()) {
      const outcome = await this.undoOne(actionId, entries, target.messageIds, signal);
      if (outcome === "cancelled") return { ok: true, value: { outcomes, cancelled: true } };
      outcomes.push(outcome);
    }
    return { ok: true, value: { outcomes, cancelled: false } };
  }

  private async undoOne(
    actionId: ActionId,
    entries: readonly ActionLog[],
    only: ReadonlySet<MessageId> | undefined,
    signal: CancelSignal,
  ): Promise<UndoOutcome | "cancelled"> {
    if (!entries.some((e) => e.outcome === "applied")) return { status: "not-applied", actionId };
    const wanted = stillChanged(entries)
      .map(({ entry, messageIds }) => ({
        entry,
        messageIds: only === undefined ? messageIds : messageIds.filter((id) => only.has(id)),
      }))
      .filter((part) => part.messageIds.length > 0);
    if (wanted.length === 0) return { status: "already-undone", actionId };
    if (wanted.some(({ entry }) => entry.irreversible || entry.inverse === null)) {
      return { status: "irreversible", actionId };
    }
    for (const part of wanted.reverse()) {
      if (signal.aborted) return "cancelled";
      const outcome = await this.restore(part, signal);
      if (outcome !== null) return outcome;
    }
    return { status: "undone", actionId };
  }

  private async restore(
    { entry, messageIds }: StillChanged,
    signal: CancelSignal,
  ): Promise<UndoOutcome | "cancelled" | null> {
    const { actionId } = entry;
    if (entry.inverse === null) return { status: "irreversible", actionId };
    const inverse = { ...entry.inverse, messageIds: [...messageIds] };
    const result = await this.deps.provider.applyCommands([inverse], signal);
    if (result.ok) {
      const saved = await this.recordRestored(entry, result.value[0]?.command ?? inverse);
      return saved.ok ? null : { status: "failed", actionId, error: saved.error };
    }
    return this.settleFailure(entry, inverse, result.error);
  }

  private async settleFailure(
    entry: ActionLog,
    inverse: Command,
    error: MailProviderError,
  ): Promise<UndoOutcome | "cancelled"> {
    const { actionId } = entry;
    const done = error instanceof PartiallyApplied ? error.applied.map((a) => a.command) : [];
    for (const command of done) {
      const saved = await this.recordRestored(entry, command);
      if (!saved.ok) return { status: "failed", actionId, error: saved.error };
    }
    const cause = error instanceof PartiallyApplied ? error.failure : error;
    if (cause instanceof Cancelled) return "cancelled";
    const restored = new Set(done.flatMap((command) => command.messageIds));
    const failure: ActionLog = {
      ...this.baseOf(entry),
      outcome: "failed",
      command: { ...inverse, messageIds: inverse.messageIds.filter((id) => !restored.has(id)) },
      inverse: null,
      irreversible: false,
      errorCode: error.code,
    };
    await new RecordEntry(this.deps).execute({
      entry: failure,
      type: "ActionFailed",
      errorCode: error.code,
    });
    return { status: "failed", actionId, error };
  }

  private recordRestored(entry: ActionLog, command: Command) {
    const undone: ActionLog = {
      ...this.baseOf(entry),
      outcome: "undone",
      command,
      inverse: inverseOf(command),
      irreversible: false,
    };
    return new RecordEntry(this.deps).execute({ entry: undone, type: "ActionUndone" });
  }

  private baseOf(entry: ActionLog) {
    return {
      schemaVersion: 1 as const,
      id: unwrap(makeLogId(this.deps.ids.next("log"))),
      workspaceId: entry.workspaceId,
      actionId: entry.actionId,
      idempotencyKey: entry.idempotencyKey,
      ...(entry.batchId === undefined ? {} : { batchId: entry.batchId }),
      at: this.deps.clock.now().toISOString(),
    };
  }
}
