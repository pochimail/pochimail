import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { z } from "zod";

export const headWeightsSchema = z.object({
  schemaVersion: z.literal(1),
  embedderId: z.string().min(1),
  dimensions: z.int().positive(),
  weights: z.record(z.enum(EMAIL_TYPES), z.array(z.number())),
  biases: z.record(z.enum(EMAIL_TYPES), z.number()),
  temperature: z.number().positive(),
  thresholds: z.record(z.enum(EMAIL_TYPES), z.number().min(0).max(2)),
});
export type HeadWeights = z.infer<typeof headWeightsSchema>;
