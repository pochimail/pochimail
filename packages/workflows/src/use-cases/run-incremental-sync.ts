import { type AccountState, accountStateEvent } from "@pochimail/accounts/events";
import { RefreshSignals } from "@pochimail/classification/use-cases/refresh-signals";
import type { Clock } from "@pochimail/kernel/clock";
import { type AsyncResult, type CancelSignal, createCancelSource } from "@pochimail/kernel/common";
import {
  AuthExpired,
  Cancelled,
  type DomainError,
  type NotFound,
  RateLimited,
  type StorageError,
} from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { sanitizeIncoming } from "@pochimail/mailbox/policies/sanitize-incoming";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { UpsertThreads } from "@pochimail/mailbox/use-cases/upsert-threads";
import type { DomainEvent, DomainEventOf, DomainEventType } from "../events.ts";
import { flagSuspicious } from "../flag-suspicious.ts";
import type { MailProvider } from "../ports/mail-provider.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";
import { readAccountEvent } from "../read-account-event.ts";
import { MAILBOX_STATE_SCOPE } from "./read-mailbox-state.ts";
import { RecordReplies } from "./record-replies.ts";

const DEFAULT_CURSOR_SCOPE = "inbox";
const DEFAULT_RATE_LIMIT_DELAY_MS = 60_000;

export interface CursorCodec {
  readonly scope: string;
  encode(cursor: SyncCursor): SyncCursor;
  decode(stored: SyncCursor | null): SyncCursor | null;
}

interface RunIncrementalSyncDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly provider: MailProvider;
  readonly clock: Clock;
  readonly cursorCodec?: CursorCodec;
  /** Lets the app answer between pages when a first reply re-reads an account's signals. */
  readonly pause?: () => Promise<void>;
}

interface RunIncrementalSyncRequest {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
  readonly cursorScope?: string;
}

interface Progress {
  readonly batches: number;
  readonly fetched: number;
  readonly stored: number;
}

type RunIncrementalSyncOutcome =
  | (Progress & { readonly status: "completed"; readonly restarted: boolean })
  | (Progress & { readonly status: "paused" })
  | (Progress & { readonly status: "rate-limited"; readonly resumeAt: string })
  | (Progress & { readonly status: "needs-reauth" });

type RunIncrementalSyncError = StorageError | NotFound | Cancelled | DomainError;

export class RunIncrementalSync {
  constructor(private readonly deps: RunIncrementalSyncDeps) {}

  async execute(
    request: RunIncrementalSyncRequest,
    signal: CancelSignal,
  ): AsyncResult<RunIncrementalSyncOutcome, RunIncrementalSyncError> {
    const { uow, provider } = this.deps;
    const { workspaceId, accountId } = request;
    const scope = request.cursorScope ?? DEFAULT_CURSOR_SCOPE;

    const account = await uow.reads.accounts.get(workspaceId, accountId);
    if (!account.ok) return account;
    const { cursorCodec } = this.deps;
    const stored = await uow.reads.cursors.get(workspaceId, accountId, cursorCodec?.scope ?? scope);
    if (!stored.ok) return stored;

    let cursor: SyncCursor | null = cursorCodec ? cursorCodec.decode(stored.value) : stored.value;
    let progress: Progress = { batches: 0, fetched: 0, stored: 0 };
    let restarted = false;

    const event = <T extends DomainEventType>(
      type: T,
      id: string,
      payload: DomainEventOf<T>["payload"],
    ): DomainEvent =>
      ({
        id,
        type,
        version: 1,
        workspaceId,
        occurredAt: this.deps.clock.now().toISOString(),
        payload,
      }) as DomainEvent;
    const state = (s: AccountState) =>
      accountStateEvent({
        workspaceId,
        accountId,
        state: s,
        occurredAt: this.deps.clock.now().toISOString(),
      });
    const emit = (events: readonly DomainEvent[]) =>
      uow.run(async (tx) => {
        for (const e of events) {
          const appended = await tx.outbox.append({ kind: "event", event: e });
          if (!appended.ok) return appended;
        }
        return ok(undefined);
      });
    const pausedByCaller = async (): AsyncResult<
      RunIncrementalSyncOutcome,
      RunIncrementalSyncError
    > => {
      const left = await emit([state("connected")]);
      return left.ok ? ok({ status: "paused", ...progress }) : left;
    };

    const began = await emit([state("syncing")]);
    if (!began.ok) return began;

    for (;;) {
      if (signal.aborted) return pausedByCaller();
      const position = cursor?.token ?? "start";
      const batch = await provider.sync(cursor, signal);

      if (!batch.ok) {
        const failure = batch.error;
        if (failure instanceof Cancelled) return pausedByCaller();
        if (failure instanceof RateLimited) {
          const resumeAt = new Date(
            this.deps.clock.now().getTime() + (failure.retryAfterMs ?? DEFAULT_RATE_LIMIT_DELAY_MS),
          ).toISOString();
          const paused = await emit([state("paused")]);
          return paused.ok ? ok({ status: "rate-limited", resumeAt, ...progress }) : paused;
        }
        if (failure instanceof AuthExpired) {
          const reauth = await emit([state("needs_reauth")]);
          return reauth.ok ? ok({ status: "needs-reauth", ...progress }) : reauth;
        }
        await emit([state("connected")]);
        return batch;
      }

      const { messages, nextCursor, hasMore, removed = [] } = batch.value;
      const keep = messages
        .map(readAccountEvent)
        .flatMap((m) => sanitizeIncoming(m, request))
        .map(flagSuspicious);
      const key = `${accountId}:${scope}:${position}`;
      const committed = await uow.run(async (tx) => {
        const rows = await tx.repositories.messages.upsertMany(keep);
        if (!rows.ok) return rows;
        const threads = await new UpsertThreads().execute(tx, keep);
        if (!threads.ok) return threads;
        const gone = await tx.repositories.messages.markTrashed(workspaceId, accountId, removed);
        if (!gone.ok) return gone;
        // An expired history lost what was archived or deleted meanwhile: read it again.
        if (batch.value.restarted) {
          const again = await tx.repositories.cursors.set(workspaceId, accountId, {
            scope: MAILBOX_STATE_SCOPE,
            token: "",
          });
          if (!again.ok) return again;
        }
        const saved = await tx.repositories.cursors.set(
          workspaceId,
          accountId,
          cursorCodec ? cursorCodec.encode(nextCursor) : nextCursor,
        );
        if (!saved.ok) return saved;
        const events = [
          event("SyncBatchFetched", `${key}:fetched`, { accountId, fetched: messages.length }),
          event("MessagesUpserted", `${key}:upserted`, { accountId, count: keep.length }),
        ];
        for (const e of events) {
          const appended = await tx.outbox.append({ kind: "event", event: e });
          if (!appended.ok) return appended;
        }
        return ok(undefined);
      });
      if (!committed.ok) return committed;
      const protectedNow = await this.refreshStored(request, keep);
      if (!protectedNow.ok) return protectedNow;
      const owner = account.value.address.toLowerCase();
      if (keep.some((m) => m.from.toLowerCase() === owner)) {
        const answered = await this.protectAnswered(request);
        if (!answered.ok) return answered;
      }

      progress = {
        batches: progress.batches + 1,
        fetched: progress.fetched + messages.length,
        stored: progress.stored + keep.length,
      };
      restarted = restarted || batch.value.restarted;
      cursor = nextCursor;
      if (!hasMore) break;
    }

    const done = await emit([state("connected")]);
    return done.ok ? ok({ status: "completed", restarted, ...progress }) : done;
  }

  /** A first reply to someone protects all their mail, not only this batch. */
  private async protectAnswered(
    request: RunIncrementalSyncRequest,
  ): AsyncResult<void, RunIncrementalSyncError> {
    const { uow, clock, pause = async () => {} } = this.deps;
    const first = await new RecordReplies({ uow }).execute(request);
    if (!first.ok) return first;
    if (first.value === 0) return ok(undefined);
    const refreshed = await new RefreshSignals({ uow, clock, pause }).execute(
      request,
      createCancelSource().signal,
    );
    return refreshed.ok ? ok(undefined) : refreshed;
  }

  /** A star added to mail already sorted protects it now, not at the next daily refresh. */
  private async refreshStored(
    request: RunIncrementalSyncRequest,
    stored: readonly IncomingMessage[],
  ): AsyncResult<void, RunIncrementalSyncError> {
    const { uow, clock } = this.deps;
    const sorted = await uow.reads.derived.listForMessages(
      request.workspaceId,
      stored.map((m) => m.id),
    );
    if (!sorted.ok) return sorted;
    if (sorted.value.length === 0) return ok(undefined);
    const refreshed = await new RefreshSignals({ uow, clock, pause: async () => {} }).forMessages(
      request,
      sorted.value.map((d) => d.messageId),
      // The batch is already saved, so its protection is saved too, even when the sync is stopping.
      createCancelSource().signal,
    );
    return refreshed.ok ? ok(undefined) : refreshed;
  }
}
