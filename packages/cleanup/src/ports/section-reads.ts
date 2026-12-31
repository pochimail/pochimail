import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SenderConfidence } from "../policies/sender-confidence.ts";

interface SectionQuery {
  readonly category: string;
  readonly protectingSignals: readonly string[];
}

export interface ConfidenceTotals {
  readonly senders: number;
  readonly emails: number;
  readonly size: number | null;
  readonly unsubscribable: number;
  /** What an archive would move: the mail still in the inbox, and who sent it. */
  readonly archivable: {
    readonly senders: number;
    readonly emails: number;
    readonly size: number | null;
  };
}

export type SectionTotals = Readonly<Record<SenderConfidence, ConfidenceTotals>>;

interface SenderAt {
  readonly accountId: string;
  readonly key: string;
}

type WeeklyVolume = readonly number[];

export interface AskableSender {
  readonly accountId: AccountId;
  readonly senderHash: string;
  readonly domain: string;
  readonly newestMessageId: MessageId;
  readonly emails: number;
  readonly canUnsubscribe: boolean;
}

export interface AskableSenderQuery {
  readonly categories: readonly string[];
  readonly protectingSignals: readonly string[];
  readonly newestAfter: string;
  readonly min: number;
  readonly except: readonly { readonly accountId: string; readonly senderHash: string }[];
  readonly only?: string;
}

export interface SenderMail {
  readonly accountId: string;
  readonly senderHash: string;
  readonly domain: string;
  readonly firstAfter?: string;
}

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
      /** For an archive: mail already out of the inbox is left out. */
      readonly inboxOnly?: boolean;
    },
  ): AsyncResult<readonly MessageId[], StorageError>;
  /** Only mail still in the inbox: an accepted sender's mail is archived. */
  messageIdsOfAcceptedSender(
    ws: WorkspaceId,
    accountId: AccountId,
    q: {
      readonly senderHash: string;
      readonly since: string;
      readonly onlyIfWrittenAfter?: string;
      readonly exceptCategories: readonly string[];
      readonly protectingSignals: readonly string[];
      readonly limit: number;
    },
  ): AsyncResult<readonly MessageId[], StorageError>;
  askableSender(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    q: AskableSenderQuery,
  ): AsyncResult<AskableSender | undefined, StorageError>;
  senderMail(
    ws: WorkspaceId,
    senders: readonly {
      readonly accountId: string;
      readonly senderHash: string;
      readonly after: string;
    }[],
  ): AsyncResult<readonly SenderMail[], StorageError>;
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
