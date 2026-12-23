import { t } from "@pochimail/ui/i18n/format.ts";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import {
  type NotificationScreen,
  type NotifyMessage,
  notifyMessageSchema,
} from "#shared/notifications.ts";

export const COALESCE_WINDOW_MS = 15 * 60_000;
export const DAILY_CAP = 10;
const DAY_MS = 24 * 60 * 60_000;

const QUIET_FROM_HOUR = 22;
const QUIET_UNTIL_HOUR = 8;
const isQuiet = (at: number): boolean => {
  const hour = new Date(at).getHours();
  return hour >= QUIET_FROM_HOUR || hour < QUIET_UNTIL_HOUR;
};

const SCREEN_OF_KIND: Record<NotifyMessage["kind"], NotificationScreen> = {
  "scan-complete": "overview",
  "digest-ready": "overview",
  "review-waiting": "overview",
};

export interface ShownNotification {
  on(event: "click" | "close", listener: () => void): unknown;
  show(): void;
}

export const showWorkerNotifications = (options: {
  readonly worker: { on(event: "message", listener: (message: unknown) => void): unknown };
  readonly create: (content: { title: string; body: string }) => ShownNotification | undefined;
  readonly now: () => number;
  readonly osLocale: UserLocale;
  readonly open: (screen: NotificationScreen) => void;
}): void => {
  const lastByKind = new Map<string, number>();
  const alive = new Set<ShownNotification>();
  let shownAt: number[] = [];
  options.worker.on("message", (message) => {
    const parsed = notifyMessageSchema.safeParse(message);
    if (!parsed.success) return;
    const { kind, count, locale } = parsed.data;
    const now = options.now();
    if (isQuiet(now)) return;
    shownAt = shownAt.filter((at) => now - at < DAY_MS);
    const last = lastByKind.get(kind);
    if (shownAt.length >= DAILY_CAP || (last !== undefined && now - last < COALESCE_WINDOW_MS))
      return;
    const text = { locale: locale ?? options.osLocale };
    const notification = options.create({
      title: t(`notify.${kind}.title`, undefined, text),
      body: t(`notify.${kind}.body`, { count }, text),
    });
    if (notification === undefined) return;
    lastByKind.set(kind, now);
    shownAt.push(now);
    alive.add(notification);
    notification.on("click", () => {
      alive.delete(notification);
      options.open(SCREEN_OF_KIND[kind]);
    });
    notification.on("close", () => void alive.delete(notification));
    notification.show();
  });
};
