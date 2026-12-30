import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { Result } from "@pochimail/kernel/result";
import type { ConnectionDismissalRepository } from "./connection-dismissal-repository.ts";
import type { ConnectionMarkRepository } from "./connection-mark-repository.ts";
import type { ConnectionReads } from "./connection-reads.ts";

export interface ConnectionTransaction {
  readonly repositories: {
    readonly connectionDismissals: ConnectionDismissalRepository;
    readonly connectionMarks: ConnectionMarkRepository;
  };
}

export interface ConnectionUnitOfWork {
  readonly reads: {
    readonly connections: ConnectionReads;
    readonly connectionDismissals: Pick<ConnectionDismissalRepository, "list">;
    readonly connectionMarks: Pick<ConnectionMarkRepository, "list">;
  };
  run<T, E>(
    work: (tx: ConnectionTransaction) => Promise<Result<T, E>>,
    signal?: CancelSignal,
  ): AsyncResult<T, E | StorageError | Cancelled>;
}
