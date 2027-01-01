import type { Classifier } from "../ports/classifier.ts";
import { createLayeredClassifier } from "./layered-classifier.ts";
import { createRulesClassifier, RULES_UNSURE_REASON } from "./rules-classifier.ts";

// What sorts mail: the rules, then the layers a device can run, then "personal" as unsure.
export const createAppClassifier = (layers: readonly Classifier[] = []): Classifier =>
  createLayeredClassifier([createRulesClassifier(), ...layers], {
    category: "personal",
    confidence: 0.3,
    reason: RULES_UNSURE_REASON,
  });
