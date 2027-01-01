import { CLEANABLE_LABELS } from "@pochimail/kernel/cleanable";
import { ok } from "@pochimail/kernel/result";
import type { EmailType } from "../model/email-type.ts";
import type { Classifier } from "../ports/classifier.ts";
import { createLayeredClassifier } from "./layered-classifier.ts";
import { createRulesClassifier, RULES_UNSURE_REASON } from "./rules-classifier.ts";

const CLEANABLE: ReadonlySet<EmailType> = new Set(CLEANABLE_LABELS);

const protectingOnly = (layer: Classifier): Classifier => ({
  async classify(messages, signal) {
    const result = await layer.classify(messages, signal);
    return result.ok ? ok(result.value.filter((c) => !CLEANABLE.has(c.category))) : result;
  },
});

// What sorts mail: the rules, then the layers a device can run, then "personal" as unsure.
// Only the rules may call mail cleanable; a device layer may only protect it.
export const createAppClassifier = (layers: readonly Classifier[] = []): Classifier =>
  createLayeredClassifier([createRulesClassifier(), ...layers.map(protectingOnly)], {
    category: "personal",
    confidence: 0.3,
    reason: RULES_UNSURE_REASON,
  });
