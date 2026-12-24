import { NOTIFICATION_KINDS } from "@pochimail/workflows/ports/notifier";
import { z } from "zod";
import { SETTINGS_LOCALES } from "./settings.ts";

export const notifyMessageSchema = z.object({
  type: z.literal("notify"),
  kind: z.enum(NOTIFICATION_KINDS),
  count: z.number().int().nonnegative(),
  locale: z.enum(SETTINGS_LOCALES).nullable(),
});
export type NotifyMessage = z.infer<typeof notifyMessageSchema>;

export const NOTIFICATION_SCREENS = ["overview", "settings"] as const;
export const notificationScreenSchema = z.enum(NOTIFICATION_SCREENS);
export type NotificationScreen = z.infer<typeof notificationScreenSchema>;
export const openScreenChannel = "notifications:open-screen";
