import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { SIGNAL_KINDS } from "@pochimail/classification/model/signal";
import { z } from "zod";
import { classMetricsSchema } from "./metrics.ts";

export const evalReportSchema = z.object({
  schemaVersion: z.literal(1),
  fixture: z.object({
    seed: z.int(),
    scale: z.enum(["small", "full"]),
    messages: z.int().nonnegative(),
  }),
  unclassified: z.int().nonnegative(),
  categoryAccuracy: z.number().min(0).max(1),
  categories: z.record(z.enum(EMAIL_TYPES), classMetricsSchema),
  signals: z.record(z.enum(SIGNAL_KINDS), classMetricsSchema),
  suspicious: classMetricsSchema,
});
export type EvalReport = z.infer<typeof evalReportSchema>;
