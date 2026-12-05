import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { OverviewData } from "./overview-state.ts";

export type MailboxData = OutputOf<"overview.mailbox">;

/** Each type's emails still in the mailbox: the sidebar's counts. */
export type TypeCounts = OutputOf<"mailbox.types">;

/** One month of a series: `month` is `YYYY-MM`. */
type SeriesPoint = { readonly month: string; readonly value: number };

export type LedgerRow = {
  readonly type: EmailType;
  /** The sidebar's count for the type, so the two never disagree. */
  readonly emails: number;
  /** Emails that arrived each month, from the first month with any mail; empty when none arrived in the window. */
  readonly trend: readonly SeriesPoint[];
};

export type LedgerFigures = {
  /** The sum of the rows. */
  readonly emails: number;
  /** Bytes of the mail still in the mailbox, like the rows; 0 when the provider reported no sizes. */
  readonly size: number;
  /** Bytes the clean-ups Pochi recommends would free, never more than `size`. */
  readonly canGoSize: number;
};

const arrivals = (mailbox: MailboxData, index: number): number =>
  mailbox.types.reduce((sum, row) => sum + (row.monthly[index] ?? 0), 0);

/**
 * Months before the first arrival are left out, so a new account shows its few months, not two years of zeros.
 * Mail older than the window keeps the whole window.
 */
const firstMonth = (mailbox: MailboxData): number => {
  const inWindow = mailbox.months.reduce((sum, _, index) => sum + arrivals(mailbox, index), 0);
  if (mailbox.types.reduce((sum, row) => sum + row.emails, 0) > inWindow) return 0;
  return Math.max(
    mailbox.months.findIndex((_, index) => arrivals(mailbox, index) > 0),
    0,
  );
};

/** One row per type, the largest first; ties keep the fixed order of the types. */
export const ledgerRows = (mailbox: MailboxData, counts: TypeCounts): LedgerRow[] => {
  const first = firstMonth(mailbox);
  return EMAIL_TYPES.map((type): LedgerRow => {
    const monthly = mailbox.types.find((row) => row.type === type)?.monthly ?? [];
    return {
      type,
      emails: counts[type] ?? 0,
      trend: monthly.some((value) => value > 0)
        ? mailbox.months.map((month, index) => ({ month, value: monthly[index] ?? 0 })).slice(first)
        : [],
    };
  }).sort(
    (a, b) => b.emails - a.emails || EMAIL_TYPES.indexOf(a.type) - EMAIL_TYPES.indexOf(b.type),
  );
};

/** The ledger's figures: the emails are the rows' sum, the size leaves out archived and trashed mail like the rows, and what can go is the clean-ups Pochi recommends. */
export const ledgerFigures = (
  overview: OverviewData,
  rows: readonly LedgerRow[],
): LedgerFigures => ({
  emails: rows.reduce((sum, row) => sum + row.emails, 0),
  size: overview.figures.mailboxSize,
  canGoSize: Math.min(
    overview.figures.mailboxSize,
    overview.cleanable.reduce((sum, item) => sum + item.size, 0),
  ),
});
