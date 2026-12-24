export interface AcceptedRule {
  readonly type: string;
  readonly since: string;
}

export const RULE_CONFIDENCE_THRESHOLD = 0.9;
export const RULE_MIN_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const RULE_BATCH_LIMIT = 500;
