import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import type { Embedder } from "@pochimail/classification/ports/classifier";
import { unwrap } from "@pochimail/kernel/result";
import { type HeadWeights, headWeightsSchema } from "../../src/heads/head-weights.ts";
import { featuresOf, probabilities, textOf } from "../../src/heads/heads.ts";
import type { CorpusEmail } from "./corpus.ts";

export interface Sample {
  readonly features: number[];
  readonly label: EmailType;
}

export async function toSamples(
  embedder: Embedder,
  emails: readonly CorpusEmail[],
): Promise<Sample[]> {
  const live = new AbortController().signal;
  const vectors = unwrap(await embedder.embed(emails.map(textOf), live));
  return emails.map((e, i) => ({ features: featuresOf(vectors[i] ?? [], e), label: e.type }));
}

type Linear = Pick<HeadWeights, "weights" | "biases">;
const zeros = (n: number) => Array.from({ length: n }, () => 0);

/**
 * Full-batch softmax regression with L2, started from zero: no randomness at all, so the same samples always give the
 * same weights. A bias per type; the corpus is balanced, so no class weighting.
 */
type Rows = Record<EmailType, number[]>;
const emptyRows = (size: number): Rows =>
  Object.fromEntries(EMAIL_TYPES.map((t) => [t, zeros(size)])) as Rows;

/** The summed gradient of the softmax cross-entropy over all samples. */
function gradients(model: Linear, samples: readonly Sample[], size: number) {
  const gradW = emptyRows(size);
  const gradB = Object.fromEntries(EMAIL_TYPES.map((t) => [t, 0])) as Record<EmailType, number>;
  for (const s of samples) {
    const p = probabilities(model, s.features, 1);
    for (const t of EMAIL_TYPES) {
      const delta = p[t] - (t === s.label ? 1 : 0);
      gradB[t] += delta;
      const g = gradW[t];
      for (let i = 0; i < size; i++) g[i] = (g[i] ?? 0) + delta * (s.features[i] ?? 0);
    }
  }
  return { gradW, gradB };
}

export function fit(
  samples: readonly Sample[],
  options = { epochs: 300, rate: 4, l2: 1e-4 },
): Linear {
  const size = samples[0]?.features.length ?? 0;
  const weights = emptyRows(size);
  const biases = Object.fromEntries(EMAIL_TYPES.map((t) => [t, 0])) as Record<EmailType, number>;
  for (let epoch = 0; epoch < options.epochs; epoch++) {
    const { gradW, gradB } = gradients({ weights, biases }, samples, size);
    for (const t of EMAIL_TYPES) {
      const w = weights[t];
      const g = gradW[t];
      for (let i = 0; i < size; i++)
        w[i] =
          (w[i] ?? 0) - options.rate * ((g[i] ?? 0) / samples.length + options.l2 * (w[i] ?? 0));
      biases[t] -= (options.rate * gradB[t]) / samples.length;
    }
  }
  return { weights, biases };
}

const nll = (model: Linear, held: readonly Sample[], temperature: number): number =>
  held.reduce(
    (sum, s) =>
      sum - Math.log(Math.max(probabilities(model, s.features, temperature)[s.label], 1e-12)),
    0,
  ) / held.length;

/** The temperature that minimises the negative log-likelihood on held-out samples (golden-section search). */
export function fitTemperature(model: Linear, held: readonly Sample[]): number {
  let lo = 0.05;
  let hi = 20;
  const phi = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 80; i++) {
    const a = hi - phi * (hi - lo);
    const b = lo + phi * (hi - lo);
    if (nll(model, held, a) < nll(model, held, b)) hi = b;
    else lo = a;
  }
  return Math.round(((lo + hi) / 2) * 1e4) / 1e4;
}

const BINS = 10;

/** Expected calibration error: the confidence-weighted gap between confidence and accuracy over ten bins. */
export function expectedCalibrationError(
  model: Linear,
  held: readonly Sample[],
  temperature: number,
): number {
  const bins = Array.from({ length: BINS }, () => ({ n: 0, confidence: 0, correct: 0 }));
  for (const s of held) {
    const p = probabilities(model, s.features, temperature);
    const [type, confidence] = EMAIL_TYPES.map((t) => [t, p[t]] as const).reduce((a, b) =>
      b[1] > a[1] ? b : a,
    );
    const bin = bins[Math.min(BINS - 1, Math.floor(confidence * BINS))];
    if (!bin) continue;
    bin.n++;
    bin.confidence += confidence;
    bin.correct += type === s.label ? 1 : 0;
  }
  return bins.reduce(
    (sum, b) => (b.n === 0 ? sum : sum + Math.abs(b.confidence - b.correct) / held.length),
    0,
  );
}

/** Per type, the lowest confidence at which held-out precision reaches `target`; above 1 (never) when none does. */
function fitThresholds(
  model: Linear,
  held: readonly Sample[],
  temperature: number,
  target: number,
): Record<EmailType, number> {
  const scored = held.map((s) => {
    const p = probabilities(model, s.features, temperature);
    const [type, confidence] = EMAIL_TYPES.map((t) => [t, p[t]] as const).reduce((a, b) =>
      b[1] > a[1] ? b : a,
    );
    return { type, confidence, correct: type === s.label };
  });
  return Object.fromEntries(
    EMAIL_TYPES.map((t) => {
      const mine = scored.filter((s) => s.type === t).sort((a, b) => b.confidence - a.confidence);
      let best = 1.01;
      let right = 0;
      mine.forEach((s, i) => {
        right += s.correct ? 1 : 0;
        if (right / (i + 1) >= target) best = Math.min(s.confidence, 1);
      });
      return [t, Math.floor(best * 1e4) / 1e4];
    }),
  ) as Record<EmailType, number>;
}

export interface TrainOptions {
  readonly embedderId: string;
  readonly dimensions: number;
  readonly precisionTarget: number;
}

/** Fits on `train`, then sets the temperature and the thresholds on `held`, which the fit never saw. */
export function trainHeads(
  train: readonly Sample[],
  held: readonly Sample[],
  options: TrainOptions,
): HeadWeights {
  const model = fit(train);
  const temperature = fitTemperature(model, held);
  return headWeightsSchema.parse({
    schemaVersion: 1,
    embedderId: options.embedderId,
    dimensions: options.dimensions,
    weights: model.weights,
    biases: model.biases,
    temperature,
    thresholds: fitThresholds(model, held, temperature, options.precisionTarget),
  });
}
