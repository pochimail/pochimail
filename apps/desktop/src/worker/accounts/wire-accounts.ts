import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";

export function wireAccounts(deps: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly adapters: { readonly clearClassifierCache?: (() => void) | undefined };
}): void {
  deps.bus.subscribe("AccountStateChanged", (event) => {
    if (event.payload.state === "disconnected") deps.adapters.clearClassifierCache?.();
  });
}
