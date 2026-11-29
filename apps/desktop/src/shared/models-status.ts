import { z } from "zod";

/** A manifest model id: the one string a screen may send back to choose or delete a model. */
export const modelId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9.-]*$/)
  .max(100);

/**
 * One model the tier may run, for Settings (#314): its manifest facts, and how much of it is on disk. Names come from
 * the bundled manifest, never from a file name, URL or path (ADR 0014).
 */
export const modelInfoSchema = z.object({
  id: modelId,
  role: z.enum(["embedding", "generative"]),
  name: z.string().max(100),
  publisher: z.string().max(100),
  license: z.string().max(50),
  minRamGiB: z.number().int().positive(),
  /** What the manifest says the files add up to. */
  sizeBytes: z.number().int().nonnegative(),
  /** What the files take on disk now, measured. */
  diskBytes: z.number().int().nonnegative(),
  /** The model the tier runs, or is switching to; the others are only offered. */
  inUse: z.boolean(),
  /** The default of the detected tier. */
  recommended: z.boolean(),
  state: z.enum(["not-downloaded", "downloading", "verifying", "ready", "failed"]),
});
export type ModelInfo = z.infer<typeof modelInfoSchema>;

/**
 * Where the local models stand, for the renderer and the worker. Enums and counts only: no file name, URL or path
 * (ADR 0014).
 */
export const modelsProgressSchema = z.object({
  /** `idle`: not started (no account signed in yet). `unavailable`: no model host. */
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
  /** Why `failed`, when it is: a closed set the screen can explain. */
  failure: z.enum(["hash-mismatch", "disk-full", "refused", "failed"]).nullable(),
  receivedBytes: z.number().int().nonnegative(),
  totalBytes: z.number().int().nonnegative(),
  /** Seconds left, estimated from the recent rate; `null` until there is a rate. */
  etaSeconds: z.number().int().nonnegative().nullable(),
});
export type ModelsProgress = z.infer<typeof modelsProgressSchema>;

/** The progress, and the models the detected tier may run (empty until the tier is known). */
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
