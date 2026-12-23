import { z } from "zod";

export const modelId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9.-]*$/)
  .max(100);

export const modelInfoSchema = z.object({
  id: modelId,
  role: z.enum(["embedding", "generative"]),
  name: z.string().max(100),
  publisher: z.string().max(100),
  license: z.string().max(50),
  minRamGiB: z.number().int().positive(),
  sizeBytes: z.number().int().nonnegative(),
  diskBytes: z.number().int().nonnegative(),
  inUse: z.boolean(),
  recommended: z.boolean(),
  state: z.enum(["not-downloaded", "downloading", "verifying", "ready", "failed"]),
});
export type ModelInfo = z.infer<typeof modelInfoSchema>;

export const modelsProgressSchema = z.object({
  state: z.enum([
    "idle",
    "downloading",
    "verifying",
    "paused-offline",
    "ready",
    "failed",
    "unavailable",
  ]),
  tier: z.enum(["T0", "T1", "T2"]).nullable(),
  failure: z.enum(["hash-mismatch", "disk-full", "refused", "failed"]).nullable(),
  receivedBytes: z.number().int().nonnegative(),
  totalBytes: z.number().int().nonnegative(),
  etaSeconds: z.number().int().nonnegative().nullable(),
});
export type ModelsProgress = z.infer<typeof modelsProgressSchema>;

export const modelsStatusSchema = modelsProgressSchema.extend({
  models: z.array(modelInfoSchema).max(20),
});
export type ModelsStatus = z.infer<typeof modelsStatusSchema>;

export const UNAVAILABLE_STATUS: ModelsStatus = {
  models: [],
  state: "unavailable",
  tier: null,
  failure: null,
  receivedBytes: 0,
  totalBytes: 0,
  etaSeconds: null,
};
