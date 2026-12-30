import type { Account } from "@pochimail/accounts/model/account";
import type { Clock } from "@pochimail/kernel/clock";
import {
  type CancelSignal,
  callIsolated,
  createCancelSource,
  type Unsubscribe,
} from "@pochimail/kernel/common";
import { DomainError, type ErrorCode } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { DomainEventOf } from "../events.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";
import type { ClassifyPending } from "./classify-pending.ts";
import type { FindFlaggedMail } from "./find-flagged-mail.ts";
import type { FindPastAccountEvents } from "./find-past-account-events.ts";
import type { RunIncrementalSync } from "./run-incremental-sync.ts";
import { FIRST_SCAN_DONE } from "./run-scan.ts";
import type { ScanRunner } from "./scan-runner.ts";

export type SyncResult =
  | { readonly status: "completed"; readonly stored: number; readonly restarted: boolean }
  | { readonly status: "first-scan" }
  | { readonly status: "paused" }
  | { readonly status: "rate-limited"; readonly resumeAt: string }
  | { readonly status: "needs-reauth" }
  | { readonly status: "offline" }
  | { readonly status: "failed" };

interface SyncStatus {
  readonly accountId: AccountId;
  readonly running: boolean;
  readonly last: { readonly result: SyncResult; readonly at: string } | null;
}

type SyncListener = (change: {
  readonly accountId: AccountId;
  readonly running: boolean;
  readonly result?: SyncResult;
}) => void;

interface SyncRunnerDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly scans: Pick<ScanRunner, "busy" | "latest" | "start">;
  readonly syncFor: (account: Account) => RunIncrementalSync;
  readonly classifyFor: (account: Account) => ClassifyPending;
  readonly flaggedFor: (account: Account) => Pick<FindFlaggedMail, "execute">;
  readonly pastFor: (account: Account) => Pick<FindPastAccountEvents, "execute">;
  readonly flush: () => Promise<void>;
  /** Told why old mail was not read: an error code only, since a message may quote mail. */
  readonly onPastError: (code: ErrorCode) => void;
}

export class SyncRunner {
  private readonly inFlight = new Map<AccountId, Promise<SyncResult>>();
  private readonly past = new Map<AccountId, Promise<unknown>>();
  private readonly resumeAt = new Map<AccountId, string>();
  private readonly needsReauth = new Set<AccountId>();
  private readonly last = new Map<AccountId, SyncStatus["last"]>();
  private readonly listeners = new Set<SyncListener>();
  private readonly manual = createCancelSource();

  constructor(private readonly deps: SyncRunnerDeps) {}

  run(accountId: AccountId, signal: CancelSignal, manual = false): Promise<SyncResult> {
    const running = this.inFlight.get(accountId);
    if (running) return running;
    const started = this.execute(accountId, signal, manual)
      .then((result) => this.finish(accountId, result))
      .catch(() => this.finish(accountId, { status: "failed" }));
    this.inFlight.set(accountId, started);
    this.notify({ accountId, running: true });
    return started;
  }

  async now(
    accountId?: AccountId,
  ): Promise<readonly { readonly accountId: AccountId; readonly result: SyncResult }[]> {
    const ids = accountId === undefined ? await this.accountIds() : [accountId];
    return Promise.all(
      ids.map(async (id) => ({
        accountId: id,
        result: await this.run(id, this.manual.signal, true),
      })),
    );
  }

  async settled(accountId: AccountId): Promise<void> {
    await this.inFlight.get(accountId);
  }

  reconnected(accountId: AccountId): void {
    this.needsReauth.delete(accountId);
  }

  status(accountIds: readonly AccountId[]): SyncStatus[] {
    return accountIds.map((accountId) => ({
      accountId,
      running: this.inFlight.has(accountId),
      last: this.last.get(accountId) ?? null,
    }));
  }

  onChange(listener: SyncListener): Unsubscribe {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async stop(): Promise<void> {
    this.manual.abort();
    await this.idle();
  }

  async idle(): Promise<void> {
    await Promise.all(this.inFlight.values());
    await Promise.all(this.past.values());
  }

  private finish(accountId: AccountId, result: SyncResult): SyncResult {
    this.last.set(accountId, { result, at: this.deps.clock.now().toISOString() });
    this.inFlight.delete(accountId);
    this.notify({ accountId, running: false, result });
    return result;
  }

  private async accountIds(): Promise<AccountId[]> {
    const listed = await this.deps.uow.reads.accounts.list(this.deps.workspaceId);
    return listed.ok ? listed.value.map((account) => account.id) : [];
  }

  private notify(change: Parameters<SyncListener>[0]): void {
    for (const listener of [...this.listeners]) callIsolated(() => listener(change));
  }

  private async firstScan(accountId: AccountId, manual: boolean): Promise<SyncResult | undefined> {
    const { uow, workspaceId, scans } = this.deps;
    if (scans.busy(accountId)) return { status: "first-scan" };
    const done = await uow.reads.cursors.get(workspaceId, accountId, FIRST_SCAN_DONE.scope);
    if (!done.ok) return { status: "failed" };
    if (done.value !== null) return undefined;
    if (scans.latest(accountId) === "cancelled" && !manual) return { status: "paused" };
    const started = await scans.start(accountId, { announceFailure: manual });
    return started.ok ? { status: "first-scan" } : { status: "failed" };
  }

  private async execute(
    accountId: AccountId,
    signal: CancelSignal,
    manual: boolean,
  ): Promise<SyncResult> {
    const { uow, workspaceId, clock } = this.deps;
    if (this.needsReauth.has(accountId)) return { status: "needs-reauth" };
    const account = await uow.reads.accounts.get(workspaceId, accountId);
    if (!account.ok) return { status: "failed" };
    const first = await this.firstScan(accountId, manual);
    if (first !== undefined) return first;

    const waiting = this.resumeAt.get(accountId);
    if (waiting !== undefined && Date.parse(waiting) > clock.now().getTime())
      return { status: "rate-limited", resumeAt: waiting };
    this.resumeAt.delete(accountId);

    const outcome = await this.deps
      .syncFor(account.value)
      .execute({ workspaceId, accountId }, signal)
      .catch(() => undefined);
    const classified = signal.aborted
      ? undefined
      : await this.deps
          .classifyFor(account.value)
          .execute(signal)
          .catch(() => undefined);
    const stored = outcome?.ok ? outcome.value.stored : 0;
    if (stored > 0 || (classified?.ok && classified.value.classified > 0)) {
      await this.announce(accountId, stored, classified?.ok ? classified.value.classified : 0);
    }
    await this.deps.flush();
    if (outcome?.ok && outcome.value.status === "completed") this.lookBack(account.value);
    return this.resultOf(accountId, outcome);
  }

  // Beside the sync, never inside it: new mail and sorting do not wait for old mail.
  private lookBack(account: Account): void {
    if (this.past.has(account.id)) return;
    const request = { workspaceId: this.deps.workspaceId, accountId: account.id };
    const read = async () => {
      // Flags first: until they are read, old mail cannot be cleaned up at all.
      for (const reader of [this.deps.flaggedFor(account), this.deps.pastFor(account)]) {
        const done = await reader.execute(request, this.manual.signal);
        if (!done.ok) this.reportPast(done.error.code);
      }
    };
    // A crash leaves the cursor where it was; the next sync asks for the same page.
    const page = read()
      .catch((cause: unknown) =>
        this.reportPast(cause instanceof DomainError ? cause.code : "provider.failed"),
      )
      .finally(() => this.past.delete(account.id));
    this.past.set(account.id, page);
  }

  private reportPast(code: ErrorCode): void {
    if (code !== "operation.cancelled") this.deps.onPastError(code);
  }

  private resultOf(
    accountId: AccountId,
    outcome: Awaited<ReturnType<RunIncrementalSync["execute"]>> | undefined,
  ): SyncResult {
    if (outcome === undefined) return { status: "failed" };
    if (!outcome.ok) {
      return outcome.error.code === "provider.offline"
        ? { status: "offline" }
        : { status: "failed" };
    }
    const value = outcome.value;
    if (value.status === "completed")
      return { status: "completed", stored: value.stored, restarted: value.restarted };
    if (value.status === "rate-limited") {
      this.resumeAt.set(accountId, value.resumeAt);
      return { status: "rate-limited", resumeAt: value.resumeAt };
    }
    if (value.status === "needs-reauth") {
      this.needsReauth.add(accountId);
      return { status: "needs-reauth" };
    }
    return { status: "paused" };
  }

  private async announce(accountId: AccountId, stored: number, classified: number): Promise<void> {
    const { uow, workspaceId, clock } = this.deps;
    const at = clock.now();
    const event = {
      id: `sync:${accountId}:${at.getTime()}`,
      type: "SyncCompleted",
      version: 1,
      workspaceId,
      occurredAt: at.toISOString(),
      payload: { accountId, stored, classified },
    } satisfies DomainEventOf<"SyncCompleted">;
    await uow.run((tx) => tx.outbox.append({ kind: "event", event }));
  }
}
