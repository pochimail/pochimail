import { ProposeSuggestions } from "@pochimail/cleanup/use-cases/propose-suggestions";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { errorName } from "#worker/common/error-name.ts";

/** Returns the use case so the Review procedures share it. Review is not empty after the first scan: a completed scan proposes. A failure is logged, never fatal. */
export function proposeAfterScan(options: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly uow: WorkflowUnitOfWork;
  readonly clock: Clock;
  readonly workspaceId: WorkspaceId;
  readonly logger: Logger;
}): ProposeSuggestions {
  const { bus, workspaceId, logger } = options;
  const propose = new ProposeSuggestions({ uow: options.uow, clock: options.clock });
  bus.subscribe("ScanCompleted", async (event) => {
    try {
      const proposed = await propose.execute(
        { workspaceId, accountId: event.payload.accountId },
        new AbortController().signal,
      );
      if (!proposed.ok) logger.error("suggestions not proposed", { code: proposed.error.code });
    } catch (cause) {
      logger.error(`suggestions not proposed (${errorName(cause)})`, { code: "storage.failed" });
    }
  });
  return propose;
}
