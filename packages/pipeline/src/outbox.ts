import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { EventEnvelope } from "@pochimail/kernel/event";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { JobRequest } from "./job-queue.ts";

export type OutboxEntry =
  | { readonly kind: "event"; readonly event: EventEnvelope }
  | { readonly kind: "job"; readonly workspaceId: WorkspaceId; readonly job: JobRequest };

export interface OutboxRecord {
  readonly id: string;
  readonly entry: OutboxEntry;
}

export interface OutboxStore {
  pending(limit: number): AsyncResult<readonly OutboxRecord[], StorageError>;
  markDelivered(id: string): AsyncResult<void, StorageError>;
}
