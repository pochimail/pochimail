import { z } from "zod";

export const signalSettingsSchema = z
  .object({
    recentDays: z.int().positive(),
    waitingAfterDays: z.int().positive(),
  })
  .refine((s) => s.waitingAfterDays <= s.recentDays, {
    message: "waitingAfterDays cannot exceed recentDays",
  });
export type SignalSettings = z.infer<typeof signalSettingsSchema>;

export const DEFAULT_SIGNAL_SETTINGS: SignalSettings = signalSettingsSchema.parse({
  recentDays: 14,
  waitingAfterDays: 3,
});
