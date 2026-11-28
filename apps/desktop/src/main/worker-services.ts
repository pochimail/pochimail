import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { NotificationScreen } from "../shared/notifications.ts";
import { bridgePowerToWorker, type PowerSource } from "./power-bridge.ts";
import { bridgeWindowActivityToWorker } from "./window-activity-bridge.ts";
import { type ShownNotification, showWorkerNotifications } from "./worker-notifications.ts";

type WorkerPort = Parameters<typeof showWorkerNotifications>[0]["worker"] &
  Parameters<typeof bridgePowerToWorker>[1] &
  Parameters<typeof bridgeWindowActivityToWorker>[1];

export interface WorkerServicesDeps {
  readonly power: PowerSource;
  readonly createNotification: (content: {
    title: string;
    body: string;
  }) => ShownNotification | undefined;
  readonly osLocale: UserLocale;
  readonly openScreen: (screen: NotificationScreen) => void;
}

/**
 * The main-side services one worker is wired to each time it starts (a restart wires the new worker again): its
 * notifications, the machine's power state and what the window is doing (polling follows the window, ADR 0004).
 * Returns how to unwire them.
 */
export const attachWorkerServices = (
  deps: WorkerServicesDeps,
  worker: WorkerPort,
  window: Parameters<typeof bridgeWindowActivityToWorker>[0],
): (() => void) => {
  showWorkerNotifications({
    worker,
    create: deps.createNotification,
    now: Date.now,
    osLocale: deps.osLocale,
    open: deps.openScreen,
  });
  const stopPower = bridgePowerToWorker(deps.power, worker);
  const stopActivity = bridgeWindowActivityToWorker(window, worker);
  return () => {
    stopPower();
    stopActivity();
  };
};
