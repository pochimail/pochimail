import { RecordDigestReady } from "@pochimail/cleanup/use-cases/record-digest-ready";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { ManageSettings } from "#worker/common/manage-settings.ts";
import { createCleanupProcedures } from "./cleanup-procedures.ts";
import { createDigestTally } from "./digest-tally.ts";
import {
  type PendingActionsDeps,
  replayPendingActions,
  resolvePendingActions,
} from "./pending-actions.ts";
import { proposeAfterScan } from "./propose-after-scan.ts";

/**
 * What cleanup keeps running on its own: the digest figures, the settling of actions a crash left pending (its events
 * go out with the next flush), the replay of queued actions, and the suggestions proposed after each scan.
 */
export function wireCleanup(deps: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly uow: WorkflowUnitOfWork;
  readonly clock: Clock;
  readonly workspaceId: WorkspaceId;
  readonly flush: () => Promise<void>;
  readonly adapters: PendingActionsDeps;
}) {
  const { bus, uow, clock, workspaceId, flush, adapters } = deps;
  const tally = createDigestTally();
  const recordDigest = new RecordDigestReady({ tally });
  bus.subscribe("DigestReady", (event) => recordDigest.execute(event));
  const recovery = resolvePendingActions(adapters).then(flush);
  return {
    tally,
    recovery,
    propose: proposeAfterScan({ bus, uow, clock, workspaceId, logger: adapters.logger }),
    replay: async () => {
      const report = await replayPendingActions(adapters);
      await flush();
      return report;
    },
  };
}

/** The cleanup procedures; the autonomy is read from the saved settings each time an action is applied. */
export function wireCleanupProcedures(
  deps: Omit<Parameters<typeof createCleanupProcedures>[0], "autonomy"> & {
    readonly settings: ManageSettings;
  },
) {
  const { settings, ...rest } = deps;
  return createCleanupProcedures({
    ...rest,
    autonomy: async () => {
      const current = await settings.get(rest.workspaceId);
      if (!current.ok) throw current.error;
      return current.value.autonomy;
    },
  });
}
