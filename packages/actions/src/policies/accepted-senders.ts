export const SENDER_MODES = ["watch", "archive", "failed"] as const;

export interface AcceptedSender {
  readonly accountId: string;
  readonly senderHash: string;
  readonly since: string;
  readonly mode: (typeof SENDER_MODES)[number];
}

export const STILL_WRITES_AFTER_MS = 5 * 24 * 60 * 60 * 1000;
export const AUTOMATIC_BATCH_LIMIT = 500;

export const AUTOMATIC_BATCH_PREFIX = "rule_";

export const automaticBatchId = (unique: string): string => `${AUTOMATIC_BATCH_PREFIX}${unique}`;

export const isAutomaticBatch = (batchId: string): boolean =>
  batchId.startsWith(AUTOMATIC_BATCH_PREFIX);
