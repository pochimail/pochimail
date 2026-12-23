import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError, StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { JobQueue } from "./job-queue.ts";
import type { RetryPolicy } from "./retry.ts";

export interface Stage<In, Out> {
  readonly name: string;
  readonly concurrency: number;
  process(item: In): AsyncResult<Out, DomainError>;
}

export interface PipelineCursor {
  readonly scope: string;
  readonly token: string;
}

export interface CursorStore {
  get(scope: string): AsyncResult<PipelineCursor | null, StorageError>;
  set(cursor: PipelineCursor): AsyncResult<void, StorageError>;
}

export interface SourceBatch<T> {
  readonly items: readonly T[];
  readonly nextCursor: PipelineCursor;
  readonly hasMore: boolean;
}

export type PipelineSource<T> = (
  cursor: PipelineCursor | null,
  signal: CancelSignal,
) => AsyncResult<SourceBatch<T>, DomainError>;

export interface PipelineOptions<T> {
  readonly name: string;
  readonly workspaceId: WorkspaceId;
  readonly source: PipelineSource<T>;
  readonly cursors: CursorStore;
  readonly queue: JobQueue;
  readonly clock: Clock;
  readonly random: () => number;
  readonly itemKey: (item: T) => string;
  readonly maxInFlightBatches?: number;
  readonly retryPolicy?: RetryPolicy;
}

export interface RunReport {
  readonly status: "completed" | "paused";
  readonly batches: number;
  readonly processed: number;
  readonly deferred: number;
}

export interface RetryReport {
  readonly succeeded: number;
  readonly retried: number;
  readonly deadLettered: number;
}

export interface Pipeline {
  run(signal: CancelSignal): AsyncResult<RunReport, StorageError | DomainError>;
  drainRetries(signal: CancelSignal): AsyncResult<RetryReport, StorageError>;
}

export interface PipelineBuilder<T> {
  stage<Out>(stage: Stage<T, Out>): PipelineBuilder<Out>;
  build(): Pipeline;
}
