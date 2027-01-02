import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { SyncCursor } from "./mail-reader.ts";

/** The oldest instant of mail to read, as ISO 8601; null means all of it. */
export type ReadSince = string | null;

export interface MailCountPage {
  /**
   * For each date asked, in order: the messages found so far on or after it, and whether that is
   * the last word. Totals, not what this page added.
   */
  readonly depths: readonly { readonly found: number; readonly final: boolean }[];
  /** The most the provider lets a read do in a minute; null where it publishes no limit. */
  readonly perMinute: number | null;
  /** Where to go on from, totals included; null after the last page, when every figure is final. */
  readonly next: string | null;
}

/** How far back the mail is read. The date is part of the sync position and nowhere else. */
export interface MailHistory<E extends Error = Error> {
  /** A position that names no date, and no position at all, read everything. */
  sinceOf(cursor: SyncCursor | null): ReadSince;
  /**
   * The position from which `sync` reads back to `since`, later changes included. It keeps what
   * `cursor` already read, and never reads less far than `cursor` did.
   */
  readingFrom(cursor: SyncCursor | null, since: ReadSince): SyncCursor;
  /** Counts without reading any mail. `since` is the same on every page of one count. */
  countSince(
    since: readonly ReadSince[],
    page: string | null,
    signal: CancelSignal,
  ): AsyncResult<MailCountPage, E>;
}
