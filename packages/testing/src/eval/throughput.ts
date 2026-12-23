import type { Classifier } from "@pochimail/classification/ports/classifier";
import { z } from "zod";

export const throughputBaselineSchema = z.object({
  schemaVersion: z.literal(1),
  floors: z.partialRecord(z.enum(["T0", "T1", "T2"]), z.number().positive()),
});
export type ThroughputBaseline = z.infer<typeof throughputBaselineSchema>;

export const emailsPerMinute = (emails: number, elapsedMs: number): number =>
  Math.round((emails / Math.max(elapsedMs, 1)) * 60_000);

export function describeSlowdown(
  baseline: ThroughputBaseline,
  tier: keyof ThroughputBaseline["floors"],
  speed: number,
): string[] {
  const floor = baseline.floors[tier];
  if (floor === undefined) return [`No throughput floor for tier ${tier}`];
  return speed >= floor ? [] : [`throughput ${tier}: ${speed} emails/min is below ${floor}`];
}

export function slowClassifier(inner: Classifier, msPerEmail: number): Classifier {
  return {
    async classify(messages, signal) {
      await new Promise((resolve) => setTimeout(resolve, msPerEmail * messages.length));
      return inner.classify(messages, signal);
    },
  };
}
