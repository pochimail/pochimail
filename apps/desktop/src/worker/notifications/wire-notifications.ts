import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { NotifyMessage } from "#shared/notifications.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";
import { createMainNotifier } from "./main-notifier.ts";
import { notifyOnEvents } from "./notify-on-events.ts";

/** Announces finished scans and ready digests through main; without a way to main nothing is announced. */
export function wireNotifications(deps: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly settings: ManageSettings;
  readonly workspaceId: WorkspaceId;
  readonly adapters: { readonly sendNotification?: ((message: NotifyMessage) => void) | undefined };
}): void {
  const { sendNotification } = deps.adapters;
  if (sendNotification)
    notifyOnEvents(
      deps.bus,
      createMainNotifier({
        settings: deps.settings,
        workspaceId: deps.workspaceId,
        send: sendNotification,
      }),
    );
}
