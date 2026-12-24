import { RecordDigestReady } from "@pochimail/cleanup/use-cases/record-digest-ready";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { createDigestTally } from "./digest-tally.ts";
import {
  type PendingActionsDeps,
  replayPendingActions,
  resolvePendingActions,
} from "./pending-actions.ts";
import { proposeAfterScan } from "./propose-after-scan.ts";

export function wireCleanup(deps: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly uow: WorkflowUnitOfWork;
  readonly clock: Clock;
  readonly workspaceId: WorkspaceId;
  readonly flush: () => Promise<void>;
  readonly settings: PendingActionsDeps["settings"];
  readonly adapters: Omit<PendingActionsDeps, "settings">;
}) {
  const { bus, uow, clock, workspaceId, flush } = deps;
  const adapters = { ...deps.adapters, settings: deps.settings };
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
