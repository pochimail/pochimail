import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import {
  type ErrorCode,
  type NotFound,
  Offline,
  type StorageError,
} from "@pochimail/kernel/errors";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ActionLogId as makeLogId } from "../ids.ts";
import type { ActionLog, Command } from "../model/action.ts";
import {
  type MailCommands,
  type MailProviderError,
  PartiallyApplied,
} from "../ports/mail-commands.ts";
import type { ActionsUnitOfWork } from "../ports/unit-of-work.ts";
import { RecordEntry } from "./record-entry.ts";
import { type EntryBase, settleProviderResult } from "./settle-provider-result.ts";

interface ResolvePendingActionsDeps {
  readonly uow: ActionsUnitOfWork;
  readonly providerFor: (entry: ActionLog) => AsyncResult<MailCommands, NotFound | StorageError>;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly isWithdrawn?: (entry: ActionLog) => AsyncResult<boolean, StorageError>;
}

interface ResolvePendingReport {
  readonly settled: number;
  readonly deferred: number;
}

const TRY_AGAIN_LATER: readonly ErrorCode[] = [
  "provider.offline",
  "provider.rate_limited",
  "provider.auth_expired",
  "provider.failed",
];

const REPLAYED_WHEN_STALE: readonly Command["kind"][] = ["mark-handled", "unmark-handled"];

export const MAX_REPLAY_AGE_MS = 3 * 24 * 60 * 60 * 1000;

export class ResolvePendingActions {
  constructor(private readonly deps: ResolvePendingActionsDeps) {}

  async execute(
    workspaceId: WorkspaceId,
    bootSeq: number,
    signal: CancelSignal,
  ): AsyncResult<ResolvePendingReport, StorageError> {
    const { uow } = this.deps;
    const pending = await uow.reads.actionLog.listPending(workspaceId, bootSeq);
    if (!pending.ok) return pending;
    let settled = 0;
    let deferred = 0;
    for (const entry of pending.value) {
      if (signal.aborted) break;
      const outcome = await this.resolve(entry, signal);
      if (outcome === "cancelled") break;
      if (outcome === "deferred") deferred++;
      else if (outcome === "settled") settled++;
    }
    return { ok: true, value: { settled, deferred } };
  }

  private async droppedAs(
    entry: ActionLog,
    expired: boolean,
  ): Promise<ErrorCode | "deferred" | undefined> {
    if (entry.command.kind === "unsubscribe") return "action.outcome_unknown";
    if (expired && !REPLAYED_WHEN_STALE.includes(entry.command.kind))
      return "action.outcome_unknown";
    const withdrawn = await this.deps.isWithdrawn?.(entry);
    if (withdrawn?.ok === false) return "deferred";
    return withdrawn?.value ? "operation.cancelled" : undefined;
  }

  /** Takes the entry for sending: from here it may reach the provider, so it cannot be cancelled. */
  private claim({ workspaceId, idempotencyKey }: ActionLog) {
    return this.deps.uow.run(async (tx) => {
      const { actionLog } = tx.repositories;
      const rows = await actionLog.listForKey(workspaceId, idempotencyKey);
      if (!rows.ok) return rows;
      if (rows.value.at(-1)?.outcome !== "pending") return ok("resolved" as const);
      const unsent = await actionLog.isUnsent(workspaceId, idempotencyKey);
      if (!unsent.ok) return unsent;
      const cleared = await actionLog.setUnsent(workspaceId, idempotencyKey, false);
      if (!cleared.ok) return cleared;
      return ok(unsent.value ? ("unsent" as const) : ("maybe-sent" as const));
    });
  }

  private async send(entry: ActionLog, provider: MailCommands, signal: CancelSignal) {
    const claimed = await this.claim(entry);
    if (!claimed.ok) return "deferred" as const;
    if (claimed.value === "resolved") return "skipped" as const;
    const result = await provider.applyCommands([entry.command], signal);
    return { result, wasUnsent: claimed.value === "unsent" };
  }

  /** An attempt that never left this device leaves the entry as cancellable as it was. */
  private async postpone(entry: ActionLog, error: MailProviderError, wasUnsent: boolean) {
    if (wasUnsent && error instanceof Offline && error.unsent)
      await this.deps.uow.run((tx) =>
        tx.repositories.actionLog.setUnsent(entry.workspaceId, entry.idempotencyKey, true),
      );
    return "deferred" as const;
  }

  private async resolve(
    entry: ActionLog,
    signal: CancelSignal,
  ): Promise<"settled" | "skipped" | "deferred" | "cancelled"> {
    const { uow, clock, ids } = this.deps;
    const record = new RecordEntry({ uow });
    const base = (): EntryBase => ({
      schemaVersion: 1,
      id: unwrap(makeLogId(ids.next("log"))),
      workspaceId: entry.workspaceId,
      actionId: entry.actionId,
      idempotencyKey: entry.idempotencyKey,
      ...(entry.batchId === undefined ? {} : { batchId: entry.batchId }),
      at: clock.now().toISOString(),
    });
    const close = async (errorCode: ErrorCode) => {
      const closed: ActionLog = {
        ...base(),
        outcome: "failed",
        command: entry.command,
        inverse: null,
        irreversible: false,
        errorCode,
      };
      const saved = await record.execute({ entry: closed, type: "ActionFailed", errorCode });
      return saved.ok ? "settled" : "deferred";
    };

    const expired = () => clock.now().getTime() - Date.parse(entry.at) > MAX_REPLAY_AGE_MS;
    const dropped = await this.droppedAs(entry, expired());
    if (dropped === "deferred") return dropped;
    if (dropped !== undefined) return close(dropped);
    const provider = await this.deps.providerFor(entry);
    if (!provider.ok) {
      if (provider.error.code === "storage.not_found") return close("storage.not_found");
      return expired() ? close("action.replay_expired") : "deferred";
    }
    const sent = await this.send(entry, provider.value, signal);
    if (typeof sent === "string") return sent;
    const { result, wasUnsent } = sent;
    if (
      !result.ok &&
      !(result.error instanceof PartiallyApplied) &&
      TRY_AGAIN_LATER.includes(result.error.code)
    ) {
      return expired()
        ? close("action.replay_expired")
        : this.postpone(entry, result.error, wasUnsent);
    }
    const done = await settleProviderResult({
      record,
      base,
      command: entry.command,
      result,
      closeCancelled: false,
    });
    if (done.status === "cancelled") return "cancelled";
    return done.status === "applied" || done.logId !== undefined ? "settled" : "deferred";
  }
}
