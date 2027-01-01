import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { MessageId } from "@pochimail/kernel/ids";
import type { IncomingMessage } from "../model/message.ts";

export interface SyncCursor {
  readonly scope: string;
  readonly token: string;
}

export interface SyncBatch {
  readonly messages: readonly IncomingMessage[];
  readonly nextCursor: SyncCursor;
  readonly hasMore: boolean;
  readonly restarted: boolean;
  /** Ids the provider deleted for good. */
  readonly removed?: readonly MessageId[];
}

/** One page of the mail a search matched; `next` is null after the last. */
export interface MailMatches {
  readonly messages: readonly IncomingMessage[];
  readonly next: string | null;
}

/** One page of the ids of the mail the user or the provider flagged; `next` is null after the last. */
export interface FlaggedIds {
  readonly ids: readonly MessageId[];
  readonly next: string | null;
}

/** Where one email can be shown: its own web page, or the id a mail app finds it by. */
export type MessageLink = { readonly webUrl: string } | { readonly messageId: string | null };

export type MailboxPlace = "inbox" | "trash" | "kept";

/** One page of the ids held in a place; "kept" is all the mail not in the trash, the inbox included. */
export interface MailboxStatePage {
  readonly place: MailboxPlace;
  readonly ids: readonly MessageId[];
  readonly next: string | null;
}

/** For a provider whose stored mail may have been archived or trashed without a sync seeing it. */
export interface MailboxStateReader<E extends Error = Error> {
  /** Walks every place, page after page. */
  mailboxState(page: string | null, signal: CancelSignal): AsyncResult<MailboxStatePage, E>;
  /** Which of these the provider no longer holds at all. */
  missingIds(ids: readonly MessageId[], signal: CancelSignal): AsyncResult<readonly MessageId[], E>;
}

export interface MailReader<E extends Error = Error> extends Partial<MailboxStateReader<E>> {
  sync(cursor: SyncCursor | null, signal: CancelSignal): AsyncResult<SyncBatch, E>;
  searchSubjects(
    terms: readonly string[],
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<MailMatches, E>;
  flaggedIds(page: string | null, signal: CancelSignal): AsyncResult<FlaggedIds, E>;
  /** The named mail as the provider holds it now; what it no longer holds or cannot read is left out. */
  fetchMessages(
    ids: readonly MessageId[],
    signal: CancelSignal,
  ): AsyncResult<readonly IncomingMessage[], E>;
  /** Mail whose sender the server matches to the domain; it matches loosely. */
  searchSender(
    domain: string,
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<MailMatches, E>;
  /** Read live: neither the link nor the id is kept or logged. */
  messageLink(id: MessageId, signal: CancelSignal): AsyncResult<MessageLink, E>;
}
