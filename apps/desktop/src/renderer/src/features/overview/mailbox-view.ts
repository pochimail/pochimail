import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { CLEANABLE_LABELS } from "@pochimail/cleanup/policies/labels";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { OverviewData } from "./overview-state.ts";

export type MailboxData = OutputOf<"overview.mailbox">;

/** One month of a series: `month` is `YYYY-MM`. */
type SeriesPoint = { readonly month: string; readonly value: number };

export type TypeRow = {
  readonly type: EmailType;
  readonly emails: number;
  /** Emails that arrived each month, from the first month with any mail; empty when none arrived in the window. */
  readonly trend: readonly SeriesPoint[];
  /** Only the types Pochi cleans have shares. */
  readonly cleanable: boolean;
  /** Whole percents of the type's emails: what Pochi would clean, and what is already archived or in Trash. */
  readonly canGoPercent: number;
  readonly handledPercent: number;
};

export type AccountRow = {
  readonly id: string;
  readonly name: string;
  readonly emails: number;
  readonly size: number;
};

/**
 * Whole percents of one total for disjoint parts. A part that exists never reads 0%, one short of the whole never
 * reads 100%, and the parts never add up to more than 100%.
 */
export const sharesOf = (parts: readonly number[], whole: number): number[] => {
  if (whole <= 0) return parts.map(() => 0);
  const shares = parts.map((part) => {
    if (part <= 0) return 0;
    if (part >= whole) return 100;
    return Math.min(99, Math.max(1, Math.round((part / whole) * 100)));
  });
  for (let excess = shares.reduce((sum, share) => sum + share, 0) - 100; excess > 0; excess--) {
    const largest = shares.indexOf(Math.max(...shares));
    if ((shares[largest] ?? 0) <= 1) break;
    shares[largest] = (shares[largest] ?? 0) - 1;
  }
  return shares;
};

/** Emails the classifier has typed: the one count behind the headline, the type rows and the growth line. */
const classifiedEmails = (mailbox: MailboxData): number =>
  mailbox.types.reduce((sum, row) => sum + row.emails, 0);

const arrivals = (mailbox: MailboxData, index: number): number =>
  mailbox.types.reduce((sum, row) => sum + (row.monthly[index] ?? 0), 0);

/**
 * Months before the first arrival are left out, so a new account shows its few months, not two years of zeros.
 * Mail older than the window keeps the whole window.
 */
const firstMonth = (mailbox: MailboxData): number => {
  const inWindow = mailbox.months.reduce((sum, _, index) => sum + arrivals(mailbox, index), 0);
  if (mailbox.types.reduce((sum, row) => sum + row.emails, 0) > inWindow) return 0;
  const first = mailbox.months.findIndex((_, index) => arrivals(mailbox, index) > 0);
  return Math.max(first, 0);
};

/** Emails in the mailbox at the end of each month: today's total minus what arrived after. Empty when there is no mail. */
const growthSeries = (mailbox: MailboxData): SeriesPoint[] => {
  let remaining = classifiedEmails(mailbox);
  if (remaining === 0) return [];
  const points: SeriesPoint[] = [];
  for (let index = mailbox.months.length - 1; index >= 0; index--) {
    points.push({ month: mailbox.months[index] ?? "", value: Math.max(0, remaining) });
    remaining -= arrivals(mailbox, index);
  }
  return points.reverse().slice(firstMonth(mailbox));
};

export type GrowthView =
  | { readonly kind: "line"; readonly points: readonly SeriesPoint[] }
  /** One month of history: a line has nothing to show yet. */
  | { readonly kind: "young" }
  /** No mail arrived in the window: the line would be a flat slab. */
  | { readonly kind: "flat" }
  | { readonly kind: "none" };

/** What the growth section shows: the line when it has a shape, else the reason it has none. */
export const growthView = (mailbox: MailboxData): GrowthView => {
  const points = growthSeries(mailbox);
  const [first, ...rest] = points;
  if (first === undefined) return { kind: "none" };
  if (rest.length === 0) return { kind: "young" };
  return rest.every((point) => point.value === first.value)
    ? { kind: "flat" }
    : { kind: "line", points };
};

const PACE_MONTHS = 12;

/** Emails a month over the last year of the series; 0 when there is under two months to average. */
export const monthlyPace = (mailbox: MailboxData): number => {
  const first = firstMonth(mailbox);
  const from = Math.max(first, mailbox.months.length - PACE_MONTHS);
  const span = mailbox.months.length - from;
  if (mailbox.months.length - first < 2) return 0;
  let total = 0;
  for (let index = from; index < mailbox.months.length; index++) total += arrivals(mailbox, index);
  return Math.round(total / span);
};

const isCleanable = (type: EmailType): boolean => CLEANABLE_LABELS.some((label) => label === type);

/** One row per type, the largest first; ties keep the fixed order of the types. */
export const typeRows = (mailbox: MailboxData, overview: OverviewData): TypeRow[] => {
  const first = firstMonth(mailbox);
  return mailbox.types
    .map((row): TypeRow => {
      const cleanable = isCleanable(row.type);
      const wanted = overview.cleanable.find((item) => item.category === row.type)?.count ?? 0;
      const [canGoPercent = 0, handledPercent = 0] = cleanable
        ? sharesOf(
            [Math.min(wanted, Math.max(0, row.emails - row.handled)), row.handled],
            row.emails,
          )
        : [];
      return {
        type: row.type,
        emails: row.emails,
        trend: row.monthly.some((value) => value > 0)
          ? mailbox.months
              .map((month, index) => ({ month, value: row.monthly[index] ?? 0 }))
              .slice(first)
          : [],
        cleanable,
        canGoPercent,
        handledPercent,
      };
    })
    .sort(
      (a, b) => b.emails - a.emails || EMAIL_TYPES.indexOf(a.type) - EMAIL_TYPES.indexOf(b.type),
    );
};

export type MailboxFigures = {
  readonly emails: number;
  /** Bytes; 0 when the provider reported no sizes. */
  readonly size: number;
  readonly canGoEmails: number;
  readonly canGoSize: number;
  readonly waiting: number;
};

/**
 * The classified count Today needs: the dashboard's own, else, when that read failed, every stored email (so nothing
 * is claimed about sorting); nothing while it is still loading.
 */
export const classifiedOr = (
  mailbox: MailboxData | undefined,
  failed: boolean,
  stored: number | undefined,
): number | undefined => {
  if (mailbox !== undefined) return classifiedEmails(mailbox);
  return failed ? stored : undefined;
};

/** The headline figures, the emails counted by what is classified. What can go is the clean-ups Pochi recommends, protected mail left out. */
export const mailboxFigures = (overview: OverviewData, mailbox: MailboxData): MailboxFigures => ({
  emails: classifiedEmails(mailbox),
  size: overview.figures.totalSize,
  canGoEmails: overview.cleanable.reduce((sum, item) => sum + item.count, 0),
  canGoSize: Math.min(
    overview.figures.totalSize,
    overview.cleanable.reduce((sum, item) => sum + item.size, 0),
  ),
  waiting: overview.waiting,
});

/** Each account with stored mail and its name, largest first. */
export const accountRows = (
  mailbox: MailboxData,
  accounts: readonly { readonly id: string; readonly displayName: string }[],
): AccountRow[] =>
  mailbox.accounts
    .flatMap((row) => {
      const account = accounts.find((item) => item.id === row.accountId);
      return account === undefined
        ? []
        : [{ id: row.accountId, name: account.displayName, emails: row.emails, size: row.size }];
    })
    .sort((a, b) => b.emails - a.emails);
