import type { AsyncResult, Page } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { ReviewFilter } from "../policies/review-filters.ts";
import type { SenderConfidence } from "../policies/sender-confidence.ts";
import type { SectionReads } from "./section-reads.ts";

export interface MessageFact {
  readonly id: MessageId;
  readonly senderHash: string;
  readonly category: string;
  readonly receivedAt: string;
  readonly opened: boolean;
  readonly hasListUnsubscribe: boolean;
  readonly hasOneClickUnsubscribe?: boolean;
  readonly size?: number;
  readonly savedCount?: number;
  readonly savedSize?: number;
}

export interface MessageFactsQuery {
  readonly accountId: AccountId;
  readonly limit: number;
  readonly cursor?: string;
  readonly afterSequence?: number;
  readonly throughSequence?: number;
}

export interface SignalFact {
  readonly messageId: MessageId;
  readonly kind: string;
  readonly confidence: number;
}

export interface DecisionFact {
  readonly messageId: MessageId;
  readonly reason: string;
  readonly confidence: number;
}

export interface AttentionCounts {
  readonly signals: Readonly<Record<string, number>>;
  readonly waiting: number;
  readonly deadlines: number;
  readonly important: number;
  readonly toReview: number;
  readonly oldestWaitingAt: string | null;
}

export interface AccountFigures {
  readonly accountId: AccountId;
  readonly emails: number;
  readonly archived: number;
  readonly savedCount: number;
  readonly savedSize: number;
  readonly deletableSize: number;
  readonly unsubscribed: number;
  readonly totalSize: number;
  readonly mailboxSize: number;
}

export interface SenderGroup {
  readonly key: string;
  readonly domain: string | null;
  readonly senders: number;
  readonly latestMessageId: MessageId;
  readonly count: number;
  readonly firstReceivedAt: string;
  readonly lastReceivedAt: string;
  readonly size: number | null;
  readonly suspicious: boolean;
  readonly protecting: boolean;
  readonly canUnsubscribe: boolean;
  readonly senderHash: string | null;
  readonly kept: boolean;
  readonly opened: number;
  readonly actionable: number;
  readonly actionableSize: number | null;
  readonly confidence: SenderConfidence;
}

export const SENDER_GROUP_SORTS = ["impact", "volume", "recent", "oldest", "name"] as const;
export type SenderGroupSort = (typeof SENDER_GROUP_SORTS)[number];

export interface SenderGroupsQuery {
  readonly category: string;
  readonly protectingSignals: readonly string[];
  readonly sort: SenderGroupSort;
  readonly limit: number;
  readonly offset: number;
  readonly domain?: string;
  readonly filter?: ReviewFilter;
  readonly confidence?: SenderConfidence;
}

export interface MatchingEmails {
  readonly emails: number;
  readonly size: number;
}

export interface MonthlyCount {
  readonly category: string;
  readonly month: string;
  readonly emails: number;
  readonly handled: number;
}

export interface RecentCounts {
  readonly received: number;
  readonly archived: number;
  readonly autoArchived: number;
  readonly trashed: number;
  readonly unsubscribed: number;
}

export interface TypeSummary {
  readonly category: string;
  readonly senders: number;
  readonly emails: number;
  readonly canUnsubscribe: number;
}

export type SenderReads = Pick<
  MailboxFacts,
  | keyof SectionReads
  | "senderGroups"
  | "emailsMatching"
  | "messageIdsOfSenders"
  | "typeSummary"
  | "unindexedSenders"
>;

export interface UnindexedSender {
  readonly senderHash: string;
  readonly messageId: MessageId;
}

export interface MailboxFacts extends SectionReads {
  accountIds(ws: WorkspaceId): AsyncResult<readonly AccountId[], StorageError>;
  query(ws: WorkspaceId, q: MessageFactsQuery): AsyncResult<Page<MessageFact>, StorageError>;
  latestSequence(ws: WorkspaceId, accountId: AccountId): AsyncResult<number, StorageError>;
  figures(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly AccountFigures[], StorageError>;
  senderGroups(
    ws: WorkspaceId,
    accountId: AccountId,
    q: SenderGroupsQuery,
  ): AsyncResult<readonly SenderGroup[], StorageError>;
  emailsMatching(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    q: Pick<SenderGroupsQuery, "category" | "protectingSignals" | "filter">,
  ): AsyncResult<MatchingEmails, StorageError>;
  monthlyCounts(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly MonthlyCount[], StorageError>;
  classifiedCounts(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<
    readonly { readonly accountId: AccountId; readonly emails: number }[],
    StorageError
  >;
  recentCounts(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    since: string,
  ): AsyncResult<RecentCounts, StorageError>;
  attention(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<AttentionCounts, StorageError>;
  messageIdsOfSenders(
    ws: WorkspaceId,
    accountId: AccountId,
    category: string,
    keys: readonly string[],
    limit: number,
    listed?: Pick<SenderGroupsQuery, "protectingSignals" | "filter"> & {
      readonly actionableOnly?: boolean;
    },
  ): AsyncResult<readonly MessageId[], StorageError>;
  handledAmong(
    ws: WorkspaceId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly MessageId[], StorageError>;
  typeSummary(
    ws: WorkspaceId,
    accountId: AccountId,
  ): AsyncResult<readonly TypeSummary[], StorageError>;
  unindexedSenders(
    ws: WorkspaceId,
    accountId: AccountId,
    limit: number,
  ): AsyncResult<readonly UnindexedSender[], StorageError>;
  decisions(
    ws: WorkspaceId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly DecisionFact[], StorageError | NotFound>;
  signals(
    ws: WorkspaceId,
    accountId: AccountId,
    ids: readonly MessageId[],
    now: Date,
  ): AsyncResult<readonly SignalFact[], StorageError | NotFound>;
}
