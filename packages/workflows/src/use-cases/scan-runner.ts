import type { Account } from "@pochimail/accounts/model/account";
import type { Clock } from "@pochimail/kernel/clock";
import { type AsyncResult, createCancelSource } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import { InvalidStateError, NotFound, RateLimited } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";
import type { RunScan } from "./run-scan.ts";

const RATE_LIMIT_WAIT_MS = 60_000;

type ScanJobStatus = "running" | "paused" | "completed" | "cancelled" | "failed";

type PauseSource = "user" | "power";

interface Job {
  readonly id: string;
  readonly accountId: AccountId;
  readonly announceFailure: boolean;
  readonly startedAt: string;
  status: ScanJobStatus;
  pausedBy: PauseSource | undefined;
  processed: number;
  finished: boolean;
  generation: number;
  stop: (() => void) | undefined;
  after: Promise<unknown> | undefined;
  run: Promise<void>;
}

interface StartOptions {
  readonly announceFailure?: boolean;
  readonly after?: Promise<unknown>;
}

interface ScanRunnerDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly newJobId: () => string;
  readonly timer: Timer;
  readonly scanFor: (
    account: Account,
    options: { readonly announceFailure: boolean },
  ) => Pick<RunScan, "execute">;
  readonly onCrash: (cause: unknown) => void;
}

export class ScanRunner {
  private readonly jobs = new Map<string, Job>();
  private readonly starting = new Map<
    AccountId,
    Promise<Result<{ jobId: string }, StorageError | NotFound>>
  >();
  private readonly running = new Set<Promise<void>>();
  private readonly retries = new Map<AccountId, () => void>();

  constructor(private readonly deps: ScanRunnerDeps) {}

  start(
    accountId: AccountId,
    options: StartOptions = {},
  ): AsyncResult<{ jobId: string }, StorageError | NotFound> {
    this.forgetRetry(accountId);
    const live = [...this.jobs.values()].find(
      (j) => j.accountId === accountId && (j.status === "running" || j.status === "paused"),
    );
    if (live) {
      if (live.status === "paused") this.drive(live);
      return Promise.resolve(ok({ jobId: live.id }));
    }
    const pending = this.starting.get(accountId);
    if (pending) return pending;
    const created = this.create(accountId, options).finally(() => this.starting.delete(accountId));
    this.starting.set(accountId, created);
    return created;
  }

  pause(jobId: string, by: PauseSource = "user"): Result<void, NotFound> {
    const job = this.jobs.get(jobId);
    if (!job) return err(new NotFound("Scan"));
    if (job.status === "running") {
      job.status = "paused";
      job.pausedBy = by;
      job.stop?.();
    } else if (job.status === "paused" && by === "user") {
      job.pausedBy = "user";
    }
    return ok(undefined);
  }

  resume(jobId: string): Result<void, NotFound | InvalidStateError> {
    const job = this.jobs.get(jobId);
    if (!job) return err(new NotFound("Scan"));
    if (job.status === "running") return ok(undefined);
    if (job.status !== "paused") return err(new InvalidStateError(`scan is ${job.status}`));
    this.drive(job);
    return ok(undefined);
  }

  cancel(jobId: string): Result<void, NotFound> {
    const job = this.jobs.get(jobId);
    if (!job) return err(new NotFound("Scan"));
    if (job.status === "running" || job.status === "paused") {
      job.status = "cancelled";
      job.stop?.();
    }
    return ok(undefined);
  }

  async stopAccount(accountId: AccountId): Promise<void> {
    const mine = [...this.jobs.values()].filter((job) => job.accountId === accountId);
    this.forgetRetry(accountId);
    for (const job of mine) this.cancel(job.id);
    await Promise.all(mine.map((job) => job.run));
  }

  private settle(job: Job, outcome: Awaited<ReturnType<RunScan["execute"]>> | undefined): void {
    if (outcome?.ok) {
      job.status = job.finished ? "completed" : "paused";
      return;
    }
    job.status = "failed";
    if (outcome?.error instanceof RateLimited)
      this.startAgainAfter(job.accountId, outcome.error.retryAfterMs ?? RATE_LIMIT_WAIT_MS);
  }

  dispose(): void {
    for (const accountId of [...this.retries.keys()]) this.forgetRetry(accountId);
  }

  private forgetRetry(accountId: AccountId): void {
    this.retries.get(accountId)?.();
    this.retries.delete(accountId);
  }

  private startAgainAfter(accountId: AccountId, waitMs: number): void {
    this.forgetRetry(accountId);
    this.retries.set(
      accountId,
      this.deps.timer.set(() => void this.start(accountId), waitMs),
    );
  }

  live(accountIds?: readonly AccountId[]): {
    jobId: string;
    accountId: AccountId;
    status: "running" | "paused";
    pausedBy: PauseSource | undefined;
    processed: number;
    waiting?: true;
  }[] {
    return [...this.jobs.values()].flatMap((job) =>
      (job.status === "running" || job.status === "paused") &&
      (accountIds === undefined || accountIds.includes(job.accountId))
        ? [
            {
              jobId: job.id,
              accountId: job.accountId,
              status: job.status,
              pausedBy: job.pausedBy,
              processed: job.processed,
              ...(job.after === undefined ? {} : { waiting: true as const }),
            },
          ]
        : [],
    );
  }

  busy(accountId: AccountId): boolean {
    return (
      this.starting.has(accountId) ||
      [...this.jobs.values()].some(
        (j) => j.accountId === accountId && (j.status === "running" || j.status === "paused"),
      )
    );
  }

  latest(accountId: AccountId): ScanJobStatus | undefined {
    return [...this.jobs.values()].filter((j) => j.accountId === accountId).at(-1)?.status;
  }

  async idle(): Promise<void> {
    await Promise.all(this.running);
  }

  private async create(
    accountId: AccountId,
    { announceFailure = true, after }: StartOptions,
  ): AsyncResult<{ jobId: string }, StorageError | NotFound> {
    const account = await this.deps.uow.reads.accounts.get(this.deps.workspaceId, accountId);
    if (!account.ok) return account;
    const job: Job = {
      id: this.deps.newJobId(),
      accountId,
      announceFailure,
      startedAt: this.deps.clock.now().toISOString(),
      status: "running",
      pausedBy: undefined,
      processed: 0,
      finished: false,
      generation: 0,
      stop: undefined,
      after,
      run: Promise.resolve(),
    };
    this.jobs.set(job.id, job);
    void after?.finally(() => {
      job.after = undefined;
    });
    this.drive(job);
    return ok({ jobId: job.id });
  }

  private drive(job: Job): void {
    const stop = createCancelSource();
    const generation = job.generation + 1;
    job.generation = generation;
    job.status = "running";
    job.pausedBy = undefined;
    job.stop = stop.abort;
    const previous = job.run;
    const stopped = new Promise<void>((resolve) => {
      stop.signal.addEventListener("abort", () => resolve(), { once: true });
    });
    const current = (async () => {
      await previous;
      await Promise.race([job.after, stopped]);
      if (job.finished) {
        if (job.generation === generation) job.status = "completed";
        return;
      }
      if (stop.signal.aborted) return;
      const found = await this.deps.uow.reads.accounts.get(this.deps.workspaceId, job.accountId);
      const outcome = found.ok
        ? await (async () =>
            this.deps
              .scanFor(found.value, { announceFailure: job.announceFailure })
              .execute(
                { jobId: job.id, processedBefore: job.processed, startedAt: job.startedAt },
                stop.signal,
              ))().catch((cause: unknown) => {
            this.deps.onCrash(cause);
            return undefined;
          })
        : undefined;
      if (outcome?.ok) {
        job.processed = outcome.value.processed;
        if (outcome.value.status === "completed") job.finished = true;
      }
      if (job.generation !== generation || job.status !== "running") {
        if (job.finished && job.generation === generation && job.status === "paused")
          job.status = "completed";
        return;
      }
      this.settle(job, outcome);
    })();
    job.run = current;
    this.running.add(current);
    void current.finally(() => this.running.delete(current));
  }
}
