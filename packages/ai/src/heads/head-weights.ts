import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { z } from "zod";

/**
 * The decision heads: one linear classifier over the embedding plus sender features. Weights are a build
 * artefact; `temperature` and the per-type `thresholds` come from held-out data and travel with them.
 */
export const headWeightsSchema = z.object({
  schemaVersion: z.literal(1),
  /** The embedder the weights were fitted on: vectors of another model mean nothing to them. */
  embedderId: z.string().min(1),
  dimensions: z.int().positive(),
  /** Per type, one weight per embedding dimension then one per sender feature. */
  weights: z.record(z.enum(EMAIL_TYPES), z.array(z.number())),
  biases: z.record(z.enum(EMAIL_TYPES), z.number()),
  /** Divides the logits before the softmax; above 1 softens an over-confident head. */
  temperature: z.number().positive(),
  /** A head answers a type only at or above this calibrated confidence; above 1 means never. */
  thresholds: z.record(z.enum(EMAIL_TYPES), z.number().min(0).max(2)),
});
export type HeadWeights = z.infer<typeof headWeightsSchema>;
