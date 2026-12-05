/** How many months the Overview's growth line and trends cover, ending with the current one. */
export const MAILBOX_MONTHS = 24;

export const MONTH_FORMAT = /^\d{4}-\d{2}$/;

/** The `YYYY-MM` of a date, in UTC like the stored `received_at`. */
export const monthOf = (date: Date): string => date.toISOString().slice(0, 7);

/** The last `count` months up to and including `now`'s, oldest first, with no gap. */
export function monthsEnding(now: Date, count: number): string[] {
  const months: string[] = [];
  for (let back = count - 1; back >= 0; back--) {
    months.push(monthOf(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1))));
  }
  return months;
}
