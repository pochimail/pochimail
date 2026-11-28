import { AiUnavailable } from "@pochimail/classification/errors";
import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import type { ClassifiableMessage } from "@pochimail/classification/model/message-facts";
import type {
  Classification,
  Classifier,
  Embedder,
} from "@pochimail/classification/ports/classifier";
import { err, ok } from "@pochimail/kernel/result";
import type { HeadWeights } from "./head-weights.ts";

export const HEADS_VERSION = "heads-1";

/** The text the embedder reads: a pure function of subject and snippet (the classifier cache relies on it). */
export const textOf = (m: Pick<ClassifiableMessage, "subject" | "snippet">): string =>
  `${m.subject}\n${m.snippet}`;

export const featuresOf = (
  embedding: Float32Array | readonly number[],
  m: Pick<ClassifiableMessage, "hasListUnsubscribe">,
): number[] => [...embedding, m.hasListUnsubscribe ? 1 : 0];

/** Probabilities over the five types, with the logits divided by `temperature`. */
export function probabilities(
  weights: Pick<HeadWeights, "weights" | "biases">,
  features: readonly number[],
  temperature: number,
): Record<EmailType, number> {
  const logits = EMAIL_TYPES.map((type) => {
    const w = weights.weights[type] ?? [];
    let sum = weights.biases[type] ?? 0;
    for (let i = 0; i < features.length; i++) sum += (w[i] ?? 0) * (features[i] ?? 0);
    return sum / temperature;
  });
  const top = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - top));
  const total = exps.reduce((a, b) => a + b, 0);
  return Object.fromEntries(EMAIL_TYPES.map((t, i) => [t, (exps[i] ?? 0) / total])) as Record<
    EmailType,
    number
  >;
}

/**
 * Layer 2: answers only what its calibrated confidence clears the type's threshold for, so Autopilot and the
 * layers after it never see a guess dressed as an answer. Unavailable when the embedder is, or when the weights were
 * fitted on another embedding model.
 */
export function createHeadsClassifier(options: {
  readonly embedder: Embedder;
  readonly embedderId: string;
  readonly weights: HeadWeights;
}): Classifier {
  const { embedder, weights, embedderId } = options;
  return {
    async classify(messages, signal) {
      if (weights.embedderId !== embedderId || weights.dimensions !== embedder.dimensions)
        return err(new AiUnavailable());
      const vectors = await embedder.embed(messages.map(textOf), signal);
      if (!vectors.ok) return vectors;
      const answers: Classification[] = [];
      messages.forEach((m, i) => {
        const p = probabilities(
          weights,
          featuresOf(vectors.value[i] ?? [], m),
          weights.temperature,
        );
        const [type, confidence] = EMAIL_TYPES.map((t) => [t, p[t]] as const).reduce((a, b) =>
          b[1] > a[1] ? b : a,
        );
        if (confidence < (weights.thresholds[type] ?? 2)) return;
        answers.push({
          messageId: m.id,
          category: type,
          confidence,
          reasons: [`heads.${type}`],
          modelVersion: HEADS_VERSION,
        });
      });
      return ok(answers);
    },
  };
}
