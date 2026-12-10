import { z } from "zod";
import { modelId, modelsStatusSchema } from "#shared/models-status.ts";

export const modelsQueries = {
  "models.status": { input: z.undefined(), output: modelsStatusSchema },
} as const;

export const modelsMutations = {
  "models.retry": { input: z.undefined(), output: z.undefined() },
  "models.select": { input: z.object({ modelId: modelId.nullable() }), output: z.boolean() },
  "models.verify": { input: z.undefined(), output: z.undefined() },
  "models.delete": { input: z.object({ modelId }), output: z.undefined() },
} as const;

export const modelsEvents = [
  z.object({ type: z.literal("ModelDownloadFailed") }),
  z.object({ type: z.literal("ModelDownloadStarted") }),
  z.object({ type: z.literal("ModelsStatusChanged") }),
] as const;
