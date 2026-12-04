import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { Notifier } from "@pochimail/workflows/ports/notifier";

/** Tells the person when a scan finishes and a digest is ready, only when there is something to say. */
export function notifyOnEvents(
  bus: Pick<EventBus<DomainEvent>, "subscribe">,
  notifier: Notifier,
): void {
  bus.subscribe("ScanCompleted", async (event) => {
    if (event.payload.processed > 0)
      await notifier.notify({ kind: "scan-complete", count: event.payload.processed });
  });
  bus.subscribe("DigestReady", async (event) => {
    if (event.payload.itemCount > 0)
      await notifier.notify({ kind: "digest-ready", count: event.payload.itemCount });
  });
}
