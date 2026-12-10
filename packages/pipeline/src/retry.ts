import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { ErrorCode, StorageError } from "@pochimail/kernel/errors";
import type { Job, JobQueue } from "./job-queue.ts";

export interface RetryPolicy {
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 5,
  baseDelayMs: 1_000,
  maxDelayMs: 300_000,
};

export function retryDelayMs(attempt: number, policy: RetryPolicy, random: () => number): number {
  const exponent = Math.min(Math.max(attempt - 1, 0), 52);
  const ceiling = Math.min(policy.maxDelayMs, policy.baseDelayMs * 2 ** exponent);
  const r = Math.min(Math.max(random(), 0), 1);
  return Math.round(ceiling / 2 + (ceiling / 2) * r);
}

export interface NackDeps {
  readonly clock: Clock;
  readonly random: () => number;
  readonly policy?: RetryPolicy;
}

export function nackJob(
  queue: JobQueue,
  job: Job,
  code: ErrorCode,
  deps: NackDeps,
): AsyncResult<"retry" | "dead-letter", StorageError> {
  const policy = deps.policy ?? DEFAULT_RETRY_POLICY;
  const exhausted = job.attempts >= policy.maxAttempts;
  const retryAt = exhausted
    ? undefined
    : new Date(
        deps.clock.now().getTime() + retryDelayMs(job.attempts, policy, deps.random),
      ).toISOString();
  return queue
    .fail(job.id, code, retryAt, job.lease)
    .then((r) => (r.ok ? { ok: true, value: exhausted ? "dead-letter" : "retry" } : r));
}
