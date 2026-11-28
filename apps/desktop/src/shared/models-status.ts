import { z } from "zod";

/**
 * Where the local models stand, for the renderer and the worker. Enums and counts only: no model name, file name,
 * URL or path (ADR 0014; names live in Settings, #314).
 */
export const modelsStatusSchema = z.object({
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
export type ModelsStatus = z.infer<typeof modelsStatusSchema>;

export const UNAVAILABLE_STATUS: ModelsStatus = {
  state: "unavailable",
  tier: null,
  failure: null,
  receivedBytes: 0,
  totalBytes: 0,
  etaSeconds: null,
};
