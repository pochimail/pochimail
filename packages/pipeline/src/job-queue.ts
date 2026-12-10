import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, ErrorCode, StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";

export interface JobRequest {
  readonly type: string;
  readonly payload: unknown;
  readonly idempotencyKey: string;
  readonly runAt?: string;
}

export interface Job extends JobRequest {
  readonly id: string;
  readonly workspaceId: WorkspaceId;
  readonly attempts: number;
  readonly lease?: string;
}

export interface JobQueue {
  enqueue(workspaceId: WorkspaceId, job: JobRequest): AsyncResult<void, StorageError>;
  claim(
    types: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<Job | null, StorageError | Cancelled>;
  complete(jobId: string, lease?: string): AsyncResult<void, StorageError>;
  fail(
    jobId: string,
    code: ErrorCode,
    retryAt?: string,
    lease?: string,
  ): AsyncResult<void, StorageError>;
}
