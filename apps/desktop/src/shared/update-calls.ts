import { z } from "zod";

export const RELEASES_URL = "https://github.com/pochimail/pochimail/releases/latest";
export const VERSION_FILE_URL = `${RELEASES_URL}/download/latest.json`;

export const updateChannels = {
  state: "update:state",
  checkNow: "update:check-now",
  setAutoCheck: "update:set-auto-check",
  dismiss: "update:dismiss",
  download: "update:download",
  announcement: "update:announcement",
  changed: "update:changed",
} as const;

export const versionSchema = z.string().regex(/^\d{1,6}\.\d{1,6}\.\d{1,6}$/);

export const updateStateSchema = z.object({
  enabled: z.boolean(),
  currentVersion: z.string().min(1).max(64),
  autoCheck: z.boolean(),
  latest: versionSchema.nullable(),
});
export type UpdateState = z.infer<typeof updateStateSchema>;

export const checkResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("disabled") }),
  z.object({ status: z.literal("up-to-date") }),
  z.object({ status: z.literal("available"), version: versionSchema }),
  z.object({ status: z.literal("failed") }),
]);
export type CheckResult = z.infer<typeof checkResultSchema>;

export const autoCheckSchema = z.boolean();
export const announcementSchema = versionSchema.nullable();
