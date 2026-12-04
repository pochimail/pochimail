import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { LearnedRuleRepository } from "@pochimail/classification/ports/learned-rule-repository";
import type { SenderHashSource } from "@pochimail/classification/ports/sender-hash-source";
import {
  createLearnedClassifier,
  putLearnedFirst,
} from "@pochimail/classification/rules/learned-layer";
import { MoveToType } from "@pochimail/classification/use-cases/move-to-type";
import { RecordCorrection } from "@pochimail/classification/use-cases/record-correction";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";

/**
 * On-device learning (#287): the person's corrections as rules, keyed by the sender hash stored with each message. The
 * learned layer goes in front of whatever classifies (the model host), and `record` is what a correction calls.
 */
export function createLearning(options: {
  readonly rules: LearnedRuleRepository;
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
}): {
  readonly putFirst: (next: Classifier) => Classifier;
  readonly record: RecordCorrection;
  readonly move: MoveToType;
} {
  const senders: SenderHashSource = {
    senderOf: async (ws, id) => {
      const message = await options.uow.reads.messages.get(ws, id);
      return message.ok
        ? {
            ok: true,
            value: { accountId: message.value.accountId, senderHash: message.value.senderHash },
          }
        : message;
    },
  };
  const { rules, workspaceId, clock, uow } = options;
  const record = new RecordCorrection({ rules, senders, clock });
  return {
    putFirst: (next) =>
      putLearnedFirst(createLearnedClassifier({ workspaceId, rules, senders }), next),
    record,
    move: new MoveToType({ uow, correction: record, clock }),
  };
}
