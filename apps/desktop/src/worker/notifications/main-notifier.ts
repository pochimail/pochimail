import { ok } from "@pochimail/kernel/result";
import type { Notifier } from "@pochimail/workflows/ports/notifier";
import type { NotifyMessage } from "#shared/notifications.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";

export const createMainNotifier = (deps: {
  readonly settings: Pick<ManageSettings, "get">;
  readonly workspaceId: Parameters<ManageSettings["get"]>[0];
  readonly send: (message: NotifyMessage) => void;
}): Notifier => ({
  async notify({ kind, count }) {
    const settings = await deps.settings.get(deps.workspaceId);
    if (settings.ok && settings.value.notifications)
      deps.send({ type: "notify", kind, count, locale: settings.value.locale });
    return ok(undefined);
  },
});
