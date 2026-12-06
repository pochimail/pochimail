import type { AsyncResult, Page } from "@pochimail/kernel/common";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { ReviewFilter } from "../policies/review-filters.ts";
import type { SenderConfidence } from "../policies/sender-confidence.ts";
import type { SectionReads } from "./section-reads.ts";

/** One stored message as plain data: the label is an opaque string owned by classification. */
export interface MessageFact {
  readonly id: MessageId;
  /** The keyed sender digest, never the address (ADR 0014); empty when the sender is unknown. */
  readonly senderHash: string;
  readonly category: string;
  readonly receivedAt: string;
  readonly opened: boolean;
  readonly hasListUnsubscribe: boolean;
  /** The provider's size estimate in bytes, when it reported one. */
  readonly size?: number;
  /** How many attachments the message carries; a number only, never a name (ADR 0014). */
  readonly savedCount?: number;
  /** Their combined size in bytes, when the provider reported one. */
  readonly savedSize?: number;
}

export interface MessageFactsQuery {
  readonly accountId: AccountId;
  readonly limit: number;
  readonly cursor?: string;
  /** Only messages stored after this ingest sequence. */
  readonly afterSequence?: number;
  /** Only messages stored up to this ingest sequence. */
  readonly throughSequence?: number;
}

/** A signal found on a message; the kind is a label owned by classification. */
export interface SignalFact {
  readonly messageId: MessageId;
  readonly kind: string;
  /** How sure the detector is; under `UNSURE_BELOW` the signal only protects, it is not counted. */
  readonly confidence: number;
}

/** The decision recorded for a message: why it was classified as it was. */
export interface DecisionFact {
  readonly messageId: MessageId;
  readonly reason: string;
  readonly confidence: number;
}

/**
 * What needs the person, counted from the stored signals over the same mail the review lists show, so each figure is
 * the total of the list its button opens.
 */
export interface AttentionCounts {
  /** Emails per signal kind (a message may carry several); only signals the detector is sure of. */
  readonly signals: Readonly<Record<string, number>>;
  /** Emails waiting for a reply that are not also from an important sender, so none counts twice. */
  readonly waiting: number;
  /** Distinct emails that need a reply, have a deadline or come from an important sender. */
  readonly toReview: number;
  /** When the oldest email still needing a reply was received; null when none. */
  readonly oldestWaitingAt: string | null;
}

/**
 * One account's Overview figures (#114), aggregated over its stored rows. Sizes are bytes;
 * a row whose size or attachment facts are unknown (stored before the provider reported them)
 * adds nothing to the sums, and an unknown archived marker is not counted as archived.
 */
export interface AccountFigures {
  readonly accountId: AccountId;
  /** Messages stored for the account. */
  readonly emails: number;
  /** Messages an applied archive action left out of the inbox. */
  readonly archived: number;
  /** Attachments the stored messages carry; a count only, never a name (ADR 0014). */
  readonly savedCount: number;
  /** Their combined size in bytes. */
  readonly savedSize: number;
  /** Size of the messages whose latest executed trash/untrash effect is trash (ADR 0012). */
  readonly deletableSize: number;
  /** Applied unsubscribe actions; one entry is one sender. */
  readonly unsubscribed: number;
  /** Combined size of the stored messages, for "out of Y GB". */
  readonly totalSize: number;
  /** Combined size of the stored messages still in the mailbox (neither archived nor in the Trash), like the sidebar's counts. */
  readonly mailboxSize: number;
}

/**
 * One row of a review list, aggregated by the store, with no content (ADR 0014): a company when its sender domain is
 * known (all its senders in one group), else one sender.
 */
export interface SenderGroup {
  /** `d:<domain>` for a company, `s:<sender hash>` for one sender: what the actions name. Never an address. */
  readonly key: string;
  /** The registrable domain when known. */
  readonly domain: string | null;
  /** How many senders the group holds. */
  readonly senders: number;
  /** The newest message of the group: the one id a display name is read from. */
  readonly latestMessageId: MessageId;
  readonly count: number;
  readonly firstReceivedAt: string;
  readonly lastReceivedAt: string;
  /** Combined size of the messages whose size is known; null when none is. */
  readonly size: number | null;
  /** Some message of the group carries a suspicious flag. */
  readonly suspicious: boolean;
  /** Some message of the group carries a stored signal that protects it (ADR 0012). */
  readonly protecting: boolean;
  /** Some message of the group offers an unsubscribe link. */
  readonly canUnsubscribe: boolean;
  /** The sender hash when the group is one sender, else null: Keep rules are per sender. */
  readonly senderHash: string | null;
  /** Some sender of the group is one the person marked Keep (ADR 0013): the group is never pre-picked. */
  readonly kept: boolean;
  /** How many of its emails the person opened. */
  readonly opened: number;
  /** Its emails an action reaches without asking: sure of their type, sender not kept, no protecting signal (ADR 0012). */
  readonly actionable: number;
  /** Combined known size of the actionable emails; null when none is known. */
  readonly actionableSize: number | null;
  /** How sure Pochi is about the group (`confidenceOf`): only a sure group is ever pre-picked. */
  readonly confidence: SenderConfidence;
}

export const SENDER_GROUP_SORTS = ["impact", "volume", "recent", "oldest", "name"] as const;
export type SenderGroupSort = (typeof SENDER_GROUP_SORTS)[number];

export interface SenderGroupsQuery {
  readonly category: string;
  /** The signal kinds that protect an email; passed in because cleanup owns that list. */
  readonly protectingSignals: readonly string[];
  /** `impact` is volume times frequency, `volume` the number of emails, `oldest` the earliest email first; `name` is the domain, else the sender hash. */
  readonly sort: SenderGroupSort;
  readonly limit: number;
  readonly offset: number;
  /** Lists the senders of this one company instead of the groups. */
  readonly domain?: string;
  /**
   * Only the mail a recommendation lists. Delete, archive and unsubscribe leave out unsure mail and any group holding
   * a protecting signal (ADR 0012), so what a row shows is what an action reaches.
   */
  readonly filter?: ReviewFilter;
  /** Only the groups of this confidence. Read it without `filter`: a filter narrows the mail a confidence is read from. */
  readonly confidence?: SenderConfidence;
}

/** The emails a list counts and their combined size in bytes; 0 when the provider reported none. */
export interface MatchingEmails {
  readonly emails: number;
  readonly size: number;
}

/** The decided emails of one type that arrived in one month (UTC `YYYY-MM`), and how many of them are archived or in the Trash. */
export interface MonthlyCount {
  readonly category: string;
  readonly month: string;
  readonly emails: number;
  readonly handled: number;
}

/** What came in and what was handled over a recent span; counts only (ADR 0014). */
export interface RecentCounts {
  /** Emails received in the span, by their stored date. */
  readonly received: number;
  /** Emails an applied archive moved out of the inbox in the span, unless that action was undone. */
  readonly archived: number;
  /** Emails an applied trash moved to the Trash in the span, unless that action was undone. */
  readonly trashed: number;
  /** Applied unsubscribe actions in the span; one is one sender. */
  readonly unsubscribed: number;
}

/** What one type of mail holds, for the header and the tabs. */
export interface TypeSummary {
  readonly category: string;
  readonly senders: number;
  readonly emails: number;
  /** Senders with at least one email that offers an unsubscribe link. */
  readonly canUnsubscribe: number;
}

/** The sender reads: groups, their sections, the ids of their mail. */
export type SenderReads = Pick<
  MailboxFacts,
  | keyof SectionReads
  | "senderGroups"
  | "emailsMatching"
  | "messageIdsOfSenders"
  | "typeSummary"
  | "unindexedSenders"
>;

/** A sender whose domain is not known yet, with the message its domain is read from. */
export interface UnindexedSender {
  readonly senderHash: string;
  readonly messageId: MessageId;
}

/** What cleanup reads about mail, as plain data. The adapter maps it from the other domains' rows. */
export interface MailboxFacts extends SectionReads {
  accountIds(ws: WorkspaceId): AsyncResult<readonly AccountId[], StorageError>;
  /** Newest first, like the mailbox listing. */
  query(ws: WorkspaceId, q: MessageFactsQuery): AsyncResult<Page<MessageFact>, StorageError>;
  /** The newest ingest sequence of the account; 0 when it has no mail. */
  latestSequence(ws: WorkspaceId, accountId: AccountId): AsyncResult<number, StorageError>;
  /** One figures row per selected account that has stored mail; an account without mail is left out. */
  figures(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly AccountFigures[], StorageError>;
  /** One aggregate read per page of one type's groups, whatever the mailbox size. */
  senderGroups(
    ws: WorkspaceId,
    accountId: AccountId,
    q: SenderGroupsQuery,
  ): AsyncResult<readonly SenderGroup[], StorageError>;
  /** The emails `senderGroups` lists over these accounts for the same query, whatever the page, and their size: what the Overview shows. */
  emailsMatching(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    q: Pick<SenderGroupsQuery, "category" | "protectingSignals" | "filter">,
  ): AsyncResult<MatchingEmails, StorageError>;
  /** One row per type and month with mail over these accounts: one aggregate read, whatever the mailbox size. Months with none are left out. */
  monthlyCounts(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<readonly MonthlyCount[], StorageError>;
  /** The decided (classified) emails of each of these accounts, archived or not: one aggregate read. An account with none is left out. */
  classifiedCounts(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<
    readonly { readonly accountId: AccountId; readonly emails: number }[],
    StorageError
  >;
  /** What these accounts received and what was applied to them from `since` (an ISO instant): one aggregate read. */
  recentCounts(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
    since: string,
  ): AsyncResult<RecentCounts, StorageError>;
  /** The attention counts over these accounts: one aggregate read, whatever the mailbox size. */
  attention(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<AttentionCounts, StorageError>;
  /**
   * The ids of the account's decided mail of one type from these groups (`SenderGroup.key`), at most `limit`. With
   * `listed`, only the mail that list shows: for a cleanup filter, the sure decisions of the groups it keeps.
   */
  messageIdsOfSenders(
    ws: WorkspaceId,
    accountId: AccountId,
    category: string,
    keys: readonly string[],
    limit: number,
    listed?: Pick<SenderGroupsQuery, "protectingSignals" | "filter"> & {
      /** Only the mail an action reaches without asking: sure of its type, sender not kept, no protecting signal (ADR 0012). */
      readonly actionableOnly?: boolean;
    },
  ): AsyncResult<readonly MessageId[], StorageError>;
  /** Of these messages, the ones the person already archived or moved to Trash; an undone action leaves the list. */
  handledAmong(
    ws: WorkspaceId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly MessageId[], StorageError>;
  /** Senders, domains and emails per type of the account's decided mail. */
  typeSummary(
    ws: WorkspaceId,
    accountId: AccountId,
  ): AsyncResult<readonly TypeSummary[], StorageError>;
  /** Up to `limit` senders of decided mail whose domain is not stored yet. */
  unindexedSenders(
    ws: WorkspaceId,
    accountId: AccountId,
    limit: number,
  ): AsyncResult<readonly UnindexedSender[], StorageError>;
  /** The decisions recorded for these messages; a message without one is left out. */
  decisions(
    ws: WorkspaceId,
    ids: readonly MessageId[],
  ): AsyncResult<readonly DecisionFact[], StorageError | NotFound>;
  /** The signals of these messages of the account at `now`, in message id order. */
  signals(
    ws: WorkspaceId,
    accountId: AccountId,
    ids: readonly MessageId[],
    now: Date,
  ): AsyncResult<readonly SignalFact[], StorageError | NotFound>;
}
