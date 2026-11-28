import { z } from "zod";
import { modelsStatusSchema } from "../models-status.ts";

/** The local models' download state: enums and counts only, never a model, file or path name. `ModelsStatusChanged` (an app event) says to ask again. */
export const modelsQueries = {
  "models.status": { input: z.undefined(), output: modelsStatusSchema },
} as const;

/** Tries the model download again after it failed. */
export const modelsMutations = {
  "models.retry": { input: z.undefined(), output: z.undefined() },
} as const;

/** Download events; `ModelsStatusChanged` says to ask `models.status` again. */
export const modelsEvents = [
  z.object({ type: z.literal("ModelDownloadFailed") }),
  z.object({ type: z.literal("ModelDownloadStarted") }),
  z.object({ type: z.literal("ModelsStatusChanged") }),
] as const;
