import type {
  AccountsTransaction,
  AccountsUnitOfWork,
} from "@pochimail/accounts/ports/unit-of-work";
import type { ActionsTransaction, ActionsUnitOfWork } from "@pochimail/actions/ports/unit-of-work";
import type {
  ClassificationTransaction,
  ClassificationUnitOfWork,
} from "@pochimail/classification/ports/unit-of-work";
import type { CleanupTransaction, CleanupUnitOfWork } from "@pochimail/cleanup/ports/unit-of-work";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { EventSink } from "@pochimail/kernel/event-sink";
import type { Result } from "@pochimail/kernel/result";
import type {
  ConnectionTransaction,
  ConnectionUnitOfWork,
} from "@pochimail/mailbox/ports/connection-unit-of-work";
import type { MailboxTransaction, MailboxUnitOfWork } from "@pochimail/mailbox/ports/unit-of-work";
import type { OutboxEntry } from "@pochimail/pipeline/outbox";

export type WriteRepositories = AccountsTransaction["repositories"] &
  MailboxTransaction["repositories"] &
  ConnectionTransaction["repositories"] &
  ClassificationTransaction["repositories"] &
  CleanupTransaction["repositories"] &
  ActionsTransaction["repositories"];

export type ReadRepositories = AccountsUnitOfWork["reads"] &
  MailboxUnitOfWork["reads"] &
  ConnectionUnitOfWork["reads"] &
  ClassificationUnitOfWork["reads"] &
  CleanupUnitOfWork["reads"] &
  ActionsUnitOfWork["reads"];

export interface Transaction {
  readonly repositories: WriteRepositories;
  readonly outbox: { append(entry: OutboxEntry): AsyncResult<void, StorageError> };
  readonly events: EventSink;
}

export interface UnitOfWork {
  readonly reads: ReadRepositories;
  run<T, E>(
    work: (tx: Transaction) => Promise<Result<T, E>>,
    signal?: CancelSignal,
  ): AsyncResult<T, E | StorageError | Cancelled>;
}
