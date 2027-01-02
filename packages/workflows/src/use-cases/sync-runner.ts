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
import type { ReadMailboxState } from "./read-mailbox-state.ts";
import type { ResortMisreadMail } from "./resort-misread-mail.ts";
import type { RunIncrementalSync } from "./run-incremental-sync.ts";
import { FIRST_SCAN_DONE } from "./run-scan.ts";
import type { ScanRunner } from "./scan-runner.ts";
import type { SyncListener, SyncResult, SyncStatus } from "./sync-result.ts";

export type { SyncResult } from "./sync-result.ts";

// These pass by themselves, or already have their own words on screen.
const PASSING: readonly ErrorCode[] = [
  "operation.cancelled",
  "provider.offline",
  "provider.rate_limited",
  "provider.auth_expired",
];

interface SyncRunnerDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly scans: Pick<ScanRunner, "busy" | "latest" | "start">;
  readonly syncFor: (account: Account) => RunIncrementalSync;
  readonly classifyFor: (account: Account) => ClassifyPending;
  readonly flaggedFor: (account: Account) => Pick<FindFlaggedMail, "execute">;
  readonly stateFor: (account: Account) => Pick<ReadMailboxState, "execute">;
  readonly pastFor: (account: Account) => Pick<FindPastAccountEvents, "execute">;
  readonly resortFor: (account: Account) => Pick<ResortMisreadMail, "execute">;
  readonly flush: () => Promise<void>;
  /** An account whose owner has not said how far back to read is left alone. */
  readonly awaitsChoice?: (accountId: AccountId) => Promise<boolean>;
  /** Told why old mail was not read: an error code only, since a message may quote mail. */
  readonly onPastError: (code: ErrorCode) => void;
  readonly onCrash: (cause: unknown) => void;
}

export class SyncRunner {
  private readonly inFlight = new Map<AccountId, Promise<SyncResult>>();
  private readonly past = new Map<AccountId, Promise<unknown>>();
  private readonly healing = new Map<AccountId, Promise<unknown>>();
  private readonly resumeAt = new Map<AccountId, string>();
  private readonly needsReauth = new Set<AccountId>();
  private readonly flagsUnread = new Set<AccountId>();
  private readonly held = new Set<AccountId>();
  private readonly last = new Map<AccountId, SyncStatus["last"]>();
  private readonly listeners = new Set<SyncListener>();
  private readonly manual = createCancelSource();

  constructor(private readonly deps: SyncRunnerDeps) {}

  run(accountId: AccountId, signal: CancelSignal, manual = false): Promise<SyncResult> {
    const running = this.inFlight.get(accountId);
    if (running) return running;
    if (this.held.has(accountId)) return Promise.resolve({ status: "paused" });
    const started = this.execute(accountId, signal, manual)
      .then((result) => this.finish(accountId, result))
      .catch((cause: unknown) => {
        this.deps.onCrash(cause);
        return this.finish(accountId, { status: "failed" });
      });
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

  /** Runs `work` while no sync of the account does, so neither overwrites the other's position. */
  async between<T>(accountId: AccountId, work: () => Promise<T>): Promise<T> {
    this.held.add(accountId);
    try {
      await this.settled(accountId);
      return await work();
    } finally {
      this.held.delete(accountId);
    }
  }

  reconnected(accountId: AccountId): void {
    this.needsReauth.delete(accountId);
  }

  status(accountIds: readonly AccountId[]): SyncStatus[] {
    return accountIds.map((accountId) => ({
      accountId,
      running: this.inFlight.has(accountId),
      last: this.last.get(accountId) ?? null,
      flagsUnread: this.flagsUnread.has(accountId),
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
    await Promise.all(this.healing.values());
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
    if (await this.deps.awaitsChoice?.(accountId)) return { status: "paused" };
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
      .catch((cause: unknown) => void this.deps.onCrash(cause));
    const classified = signal.aborted
      ? undefined
      : await this.deps
          .classifyFor(account.value)
          .execute(signal)
          .catch((cause: unknown) => void this.deps.onCrash(cause));
    const stored = outcome?.ok ? outcome.value.stored : 0;
    if (stored > 0 || (classified?.ok && classified.value.classified > 0)) {
      await this.announce(accountId, stored, classified?.ok ? classified.value.classified : 0);
    }
    await this.deps.flush();
    if (outcome?.ok && outcome.value.status === "completed") {
      this.lookBack(account.value);
      this.heal(account.value);
    }
    return this.resultOf(accountId, outcome);
  }

  // Beside the sync, never inside it: new mail and sorting do not wait for old mail.
  private lookBack(account: Account): void {
    if (this.past.has(account.id)) return;
    const request = { workspaceId: this.deps.workspaceId, accountId: account.id };
    // Flags first: until they are read, old mail cannot be cleaned up at all.
    const read = async () => {
      const flags = () => this.deps.flaggedFor(account).execute(request, this.manual.signal);
      this.noteFlags(account.id, await this.attempt(flags));
      await this.attempt(() => this.deps.stateFor(account).execute(request, this.manual.signal));
      await this.attempt(() => this.deps.pastFor(account).execute(request, this.manual.signal));
    };
    const reading = read().finally(() => this.past.delete(account.id));
    this.past.set(account.id, reading);
  }

  // Its own slot: a long walk must not hold back the next read of flags.
  private heal(account: Account): void {
    if (this.healing.has(account.id)) return;
    const request = { workspaceId: this.deps.workspaceId, accountId: account.id };
    const walk = () => this.deps.resortFor(account).execute(request, this.manual.signal);
    const healing = this.attempt(walk).finally(() => this.healing.delete(account.id));
    this.healing.set(account.id, healing);
  }

  // A crash leaves the cursor where it was; the next sync asks for the same page.
  private async attempt(
    work: () => ReturnType<FindPastAccountEvents["execute"]>,
  ): Promise<ErrorCode | undefined> {
    let code: ErrorCode;
    try {
      const done = await work();
      if (done.ok) return undefined;
      code = done.error.code;
    } catch (cause) {
      if (!(cause instanceof DomainError)) this.deps.onCrash(cause);
      code = cause instanceof DomainError ? cause.code : "provider.failed";
    }
    this.reportPast(code);
    return code;
  }

  private noteFlags(accountId: AccountId, failure: ErrorCode | undefined): void {
    if (failure !== undefined && PASSING.includes(failure)) return;
    const unread = failure !== undefined;
    if (this.flagsUnread.has(accountId) === unread) return;
    if (unread) this.flagsUnread.add(accountId);
    else this.flagsUnread.delete(accountId);
    this.notify({ accountId, running: this.inFlight.has(accountId) });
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
