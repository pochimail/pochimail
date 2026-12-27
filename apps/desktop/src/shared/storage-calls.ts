import { z } from "zod";

export const storageChannels = {
  status: "storage:status",
  restart: "storage:restart",
} as const;

export const storageStatusSchema = z.enum(["ready", "blocked"]);
export type StorageStatus = z.infer<typeof storageStatusSchema>;
