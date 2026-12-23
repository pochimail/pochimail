import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { EventSink } from "@pochimail/kernel/event-sink";
import type { Result } from "@pochimail/kernel/result";
import type { ActionLogReader, ActionLogRepository } from "./action-log-repository.ts";

export interface ActionsTransaction {
  readonly repositories: { readonly actionLog: ActionLogRepository };
  readonly events: EventSink;
}

export interface ActionsUnitOfWork {
  readonly reads: { readonly actionLog: ActionLogReader };
  run<T, E>(
    work: (tx: ActionsTransaction) => Promise<Result<T, E>>,
    signal?: CancelSignal,
  ): AsyncResult<T, E | StorageError | Cancelled>;
}
