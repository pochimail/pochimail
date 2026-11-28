import { Cancelled } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { EmailType } from "../model/email-type.ts";
import type { Classification, Classifier } from "../ports/classifier.ts";

export interface LayeredFallback {
  readonly category: EmailType;
  readonly confidence: number;
  readonly reason: string;
}

/**
 * Runs layers in order: each one sees only what the earlier ones left unanswered. A layer that is unavailable is
 * skipped, so rules still answer without a model; a cancel stops everything. What no layer decided gets `fallback`,
 * at low confidence, instead of staying in the default type.
 */
export const createLayeredClassifier = (
  layers: readonly Classifier[],
  fallback: LayeredFallback,
): Classifier => ({
  async classify(messages, signal) {
    const answered = new Map<string, Classification>();
    for (const layer of layers) {
      const rest = messages.filter((m) => !answered.has(m.id));
      if (rest.length === 0) break;
      const result = await layer.classify(rest, signal);
      if (!result.ok && result.error instanceof Cancelled) return err(result.error);
      if (result.ok) keepFirst(answered, result.value);
    }
    return ok(
      messages.map((m) => answered.get(m.id) ?? { ...fallbackAnswer(fallback), messageId: m.id }),
    );
  },
});

const keepFirst = (kept: Map<string, Classification>, more: readonly Classification[]): void => {
  for (const c of more) if (!kept.has(c.messageId)) kept.set(c.messageId, c);
};

const fallbackAnswer = (f: LayeredFallback): Omit<Classification, "messageId"> => ({
  category: f.category,
  confidence: f.confidence,
  reasons: [f.reason],
});
