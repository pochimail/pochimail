import type { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { Notification, Notifier } from "@pochimail/workflows/ports/notifier";

export interface InMemoryNotifier extends Notifier {
  readonly faults: Faults<StorageError>;
  sent(): readonly Notification[];
}

export function createInMemoryNotifier(): InMemoryNotifier {
  const sent: Notification[] = [];
  const faults = createFaults<StorageError>();
  return {
    faults,
    sent: () => sent.slice(),
    async notify(notification) {
      const failure = faults.take();
      if (failure) return err(failure);
      sent.push({ ...notification });
      return ok(undefined);
    },
  };
}
