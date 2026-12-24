import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import type { Move } from "#renderer/lib/moves.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { OverviewData } from "./overview-state.ts";

export type MailboxData = OutputOf<"overview.mailbox">;

export type TypeCounts = OutputOf<"mailbox.types">;

type SeriesPoint = { readonly month: string; readonly value: number };

export type LedgerRow = {
  readonly type: EmailType;
  readonly emails: number;
  readonly trend: readonly SeriesPoint[];
};

export type LedgerFigures = {
  readonly emails: number;
  readonly size: number;
  readonly canGoSize: number;
};

const arrivals = (mailbox: MailboxData, index: number): number =>
  mailbox.types.reduce((sum, row) => sum + (row.monthly[index] ?? 0), 0);

const firstMonth = (mailbox: MailboxData): number => {
  const inWindow = mailbox.months.reduce((sum, _, index) => sum + arrivals(mailbox, index), 0);
  if (mailbox.types.reduce((sum, row) => sum + row.emails, 0) > inWindow) return 0;
  return Math.max(
    mailbox.months.findIndex((_, index) => arrivals(mailbox, index) > 0),
    0,
  );
};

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

export const canGoSize = (overview: OverviewData, moves: readonly Move[]): number =>
  Math.min(
    overview.figures.mailboxSize,
    moves.reduce((sum, move) => sum + (move.sizeBytes ?? 0), 0),
  );

export const ledgerFigures = (
  overview: OverviewData,
  moves: readonly Move[],
  rows: readonly LedgerRow[],
): LedgerFigures => ({
  emails: rows.reduce((sum, row) => sum + row.emails, 0),
  size: overview.figures.mailboxSize,
  canGoSize: canGoSize(overview, moves),
});
