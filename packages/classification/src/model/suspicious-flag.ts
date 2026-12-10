import { z } from "zod";
import { confidenceSchema, reasonsSchema } from "./scores.ts";

export const suspiciousFlagSchema = z.object({
  reasons: reasonsSchema,
  confidence: confidenceSchema,
});
export type SuspiciousFlag = z.infer<typeof suspiciousFlagSchema>;
