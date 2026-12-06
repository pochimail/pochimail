import { z } from "zod";
import { modelId, modelsStatusSchema } from "#shared/models-status.ts";

/** The local models' download state: enums and counts only, never a model, file or path name. `ModelsStatusChanged` (an app event) says to ask again. */
export const modelsQueries = {
  "models.status": { input: z.undefined(), output: modelsStatusSchema },
} as const;

/**
 * Tries the model download again after it failed (or after a delete). `models.select` switches the generative model
 * (`null`: the recommended one) and answers false when the detected tier may not run it; only a manifest id is
 * accepted, never a URL or a path (#314). `models.verify` re-hashes the models in use; `models.delete` frees one.
 */
export const modelsMutations = {
  "models.retry": { input: z.undefined(), output: z.undefined() },
  "models.select": { input: z.object({ modelId: modelId.nullable() }), output: z.boolean() },
  "models.verify": { input: z.undefined(), output: z.undefined() },
  "models.delete": { input: z.object({ modelId }), output: z.undefined() },
} as const;

/** Download events; `ModelsStatusChanged` says to ask `models.status` again. */
export const modelsEvents = [
  z.object({ type: z.literal("ModelDownloadFailed") }),
  z.object({ type: z.literal("ModelDownloadStarted") }),
  z.object({ type: z.literal("ModelsStatusChanged") }),
] as const;
