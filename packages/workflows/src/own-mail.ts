import type { Classifier } from "@pochimail/classification/ports/classifier";
import { CLEANABLE_LABELS } from "@pochimail/kernel/cleanable";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";

const cleanable: ReadonlySet<string> = new Set(CLEANABLE_LABELS);

/** Mail you wrote never takes a type that clean-up offers, whatever a model says: it is personal. */
export function ownMailAsPersonal(classifier: Classifier, own: ReadonlySet<MessageId>): Classifier {
  return {
    async classify(messages, signal) {
      const answered = await classifier.classify(messages, signal);
      if (!answered.ok) return answered;
      return ok(
        answered.value.map((c) =>
          own.has(c.messageId) && cleanable.has(c.category)
            ? { ...c, category: "personal", confidence: 1, reasons: ["rules.person-sender"] }
            : c,
        ),
      );
    },
  };
}
