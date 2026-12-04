import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { LearnedRuleRepository } from "@pochimail/classification/ports/learned-rule-repository";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { createPowerLimiter } from "@pochimail/pipeline/power-limiter";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import { CLASSIFY_LIMITS, limitClassifier } from "@pochimail/workflows/jobs/limit-classifier";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { createLearning } from "./learning.ts";

/** The one classifier the scan and the sync after it share: the person's rules first, then the model, power-limited when power is known. */
export function wireClassifier(deps: {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly adapters: {
    readonly classifier: Classifier;
    readonly learnedRules?: LearnedRuleRepository | undefined;
    readonly power?: PowerMonitor | undefined;
  };
}) {
  const { uow, workspaceId, clock, adapters } = deps;
  const limiter = adapters.power && createPowerLimiter(adapters.power, CLASSIFY_LIMITS);
  const learning =
    adapters.learnedRules &&
    createLearning({ uow, workspaceId, clock, rules: adapters.learnedRules });
  const model = learning ? learning.putFirst(adapters.classifier) : adapters.classifier;
  return {
    classifier: limiter ? limitClassifier(model, limiter) : model,
    limited: limiter !== undefined,
    learning,
  };
}
