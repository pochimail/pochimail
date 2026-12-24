import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SenderConfidence } from "../policies/sender-confidence.ts";

export interface SectionQuery {
  readonly category: string;
  readonly protectingSignals: readonly string[];
}

export interface ConfidenceTotals {
  readonly senders: number;
  readonly emails: number;
  readonly size: number | null;
  readonly unsubscribable: number;
}

export type SectionTotals = Readonly<Record<SenderConfidence, ConfidenceTotals>>;

export interface SenderAt {
  readonly accountId: string;
  readonly key: string;
}

export interface UnattendedLimits {
  readonly receivedAfter: string;
  readonly receivedUntil: string;
  readonly minConfidence: number;
}

export type WeeklyVolume = readonly number[];

export interface SectionReads {
  confidenceTotals(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    q: SectionQuery & { readonly except: readonly SenderAt[] },
  ): AsyncResult<SectionTotals, StorageError>;
  messageIdsOfConfidence(
    ws: WorkspaceId,
    accountId: AccountId,
    q: SectionQuery & {
      readonly confidence: SenderConfidence;
      readonly except: readonly string[];
      readonly limit: number;
      readonly unattended?: UnattendedLimits;
    },
  ): AsyncResult<readonly MessageId[], StorageError>;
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
