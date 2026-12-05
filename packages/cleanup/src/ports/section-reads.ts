import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SenderConfidence } from "../policies/sender-confidence.ts";

/** One type's mail and the signal kinds that protect an email (cleanup owns that list). */
export interface SectionQuery {
  readonly category: string;
  readonly protectingSignals: readonly string[];
}

/** What one confidence of one type's senders holds, over every group whatever the page. */
export interface ConfidenceTotals {
  readonly senders: number;
  readonly emails: number;
  /** Combined size of the emails whose size is known; null when none is. */
  readonly size: number | null;
  /** Senders that offer an unsubscribe link and are not kept. */
  readonly unsubscribable: number;
}

export type SectionTotals = Readonly<Record<SenderConfidence, ConfidenceTotals>>;

/** Emails per week, oldest first: `weeks` buckets of seven days ending at `now`. */
export type WeeklyVolume = readonly number[];

/** The reads of one type's senders by confidence: a cleanup section. */
export interface SectionReads {
  /** The totals of every confidence over these accounts for one type, from one aggregate read. */
  confidenceTotals(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    q: SectionQuery,
  ): AsyncResult<SectionTotals, StorageError>;
  /**
   * The ids of the account's decided, not handled mail of one type from every group of this confidence except
   * `except` (`SenderGroup.key`), sure of its type and with no protecting signal, at most `limit`.
   */
  messageIdsOfConfidence(
    ws: WorkspaceId,
    accountId: AccountId,
    q: SectionQuery & {
      readonly confidence: SenderConfidence;
      readonly except: readonly string[];
      readonly limit: number;
    },
  ): AsyncResult<readonly MessageId[], StorageError>;
  /** The decided, not handled mail of one group (`SenderGroup.key`) of one type per week, for the `weeks` weeks before `now`. */
  weeklyVolume(
    ws: WorkspaceId,
    accountId: AccountId,
    q: {
      readonly category: string;
      readonly key: string;
      readonly weeks: number;
      readonly now: Date;
    },
  ): AsyncResult<WeeklyVolume, StorageError>;
}
