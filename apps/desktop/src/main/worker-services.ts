import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { NotificationScreen } from "#shared/notifications.ts";
import { bridgePowerToWorker, type PowerSource } from "./power-bridge.ts";
import { type ShownNotification, showWorkerNotifications } from "./worker-notifications.ts";

type WorkerPort = Parameters<typeof showWorkerNotifications>[0]["worker"] &
  Parameters<typeof bridgePowerToWorker>[1];

interface WorkerServicesDeps {
  readonly power: PowerSource;
  readonly createNotification: (content: {
    title: string;
    body: string;
  }) => ShownNotification | undefined;
  readonly osLocale: UserLocale;
  readonly openScreen: (screen: NotificationScreen) => void;
  readonly receiveOsScope: (message: unknown) => void;
}

export const attachWorkerServices = (
  deps: WorkerServicesDeps,
  worker: WorkerPort,
): (() => void) => {
  showWorkerNotifications({
    worker,
    create: deps.createNotification,
    now: Date.now,
    osLocale: deps.osLocale,
    open: deps.openScreen,
  });
  worker.on("message", deps.receiveOsScope);
  const stopPower = bridgePowerToWorker(deps.power, worker);
  return stopPower;
};
