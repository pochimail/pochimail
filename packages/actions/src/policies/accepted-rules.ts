import { CLEANABLE_LABELS, type CleanableLabel } from "@pochimail/kernel/cleanable";

export interface AcceptedRule {
  readonly type: CleanableLabel;
  readonly since: string;
}

export const RULE_CONFIDENCE_THRESHOLD = 0.9;
export const RULE_MIN_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const RULE_BATCH_LIMIT = 500;

export const RULE_BATCH_PREFIX = "rule_";

export const ruleBatchId = (type: CleanableLabel, unique: string): string =>
  `${RULE_BATCH_PREFIX}${type}_${unique}`;

export const ruleTypeOfBatch = (batchId: string): CleanableLabel | undefined =>
  CLEANABLE_LABELS.find((type) => batchId.startsWith(`${RULE_BATCH_PREFIX}${type}_`));
