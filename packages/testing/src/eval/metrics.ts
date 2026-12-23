import { z } from "zod";

export const classMetricsSchema = z.object({
  support: z.int().nonnegative(),
  truePositives: z.int().nonnegative(),
  falsePositives: z.int().nonnegative(),
  falseNegatives: z.int().nonnegative(),
  precision: z.number().min(0).max(1),
  recall: z.number().min(0).max(1),
  f1: z.number().min(0).max(1),
});
export type ClassMetrics = z.infer<typeof classMetricsSchema>;

const round = (n: number) => Math.round(n * 10_000) / 10_000;

export function metricsFromCounts(counts: {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
}): ClassMetrics {
  const { truePositives: tp, falsePositives: fp, falseNegatives: fn } = counts;
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return {
    support: tp + fn,
    truePositives: tp,
    falsePositives: fp,
    falseNegatives: fn,
    precision: round(precision),
    recall: round(recall),
    f1: round(f1),
  };
}

export interface SingleLabelSample<C extends string> {
  readonly expected: C;
  readonly predicted: C | undefined;
}

export interface MultiLabelSample<C extends string> {
  readonly expected: readonly C[];
  readonly predicted: readonly C[];
}

const tally = () => ({ truePositives: 0, falsePositives: 0, falseNegatives: 0 });

export function scoreSingleLabel<C extends string>(
  classes: readonly C[],
  samples: readonly SingleLabelSample<C>[],
): { perClass: Record<C, ClassMetrics>; accuracy: number } {
  const counts = new Map(classes.map((c) => [c, tally()]));
  let correct = 0;
  for (const { expected, predicted } of samples) {
    if (predicted === expected) {
      correct++;
      const hit = counts.get(expected);
      if (hit) hit.truePositives++;
      continue;
    }
    const missed = counts.get(expected);
    if (missed) missed.falseNegatives++;
    const wrong = predicted === undefined ? undefined : counts.get(predicted);
    if (wrong) wrong.falsePositives++;
  }
  return {
    perClass: Object.fromEntries(
      classes.map((c) => [c, metricsFromCounts(counts.get(c) ?? tally())]),
    ) as Record<C, ClassMetrics>,
    accuracy: samples.length === 0 ? 1 : round(correct / samples.length),
  };
}

export function scoreMultiLabel<C extends string>(
  classes: readonly C[],
  samples: readonly MultiLabelSample<C>[],
): Record<C, ClassMetrics> {
  const counts = new Map(classes.map((c) => [c, tally()]));
  for (const { expected, predicted } of samples) {
    const want = new Set(expected);
    const got = new Set(predicted);
    for (const [c, n] of counts) {
      if (want.has(c) && got.has(c)) n.truePositives++;
      else if (got.has(c)) n.falsePositives++;
      else if (want.has(c)) n.falseNegatives++;
    }
  }
  return Object.fromEntries(
    classes.map((c) => [c, metricsFromCounts(counts.get(c) ?? tally())]),
  ) as Record<C, ClassMetrics>;
}
