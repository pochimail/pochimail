import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";

/** What the worker does when an account's state changes: a disconnected account's mail is forgotten by the model host. */
export function wireAccounts(deps: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly adapters: { readonly clearClassifierCache?: (() => void) | undefined };
}): void {
  deps.bus.subscribe("AccountStateChanged", (event) => {
    if (event.payload.state === "disconnected") deps.adapters.clearClassifierCache?.();
  });
}
