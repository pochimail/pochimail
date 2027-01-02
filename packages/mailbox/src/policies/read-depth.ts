import type { ReadSince } from "../ports/mail-history.ts";

/** The depths a user chooses from, in months, shortest first; null is everything. */
export const READ_DEPTHS = [1, 3, 6, 12, 36, null] as const;

export type ReadDepth = (typeof READ_DEPTHS)[number];

/** Midnight UTC that many months back, so one day gives one date. */
export function sinceOfDepth(depth: ReadDepth, now: Date): ReadSince {
  if (depth === null) return null;
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() - depth;
  // 31 March less one month is the end of February, not early March.
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(now.getUTCDate(), lastDay))).toISOString();
}

/** Whether mail received then is part of a read that goes back to `since`. */
export const isWithin = (receivedAt: string, since: ReadSince): boolean =>
  since === null || Date.parse(receivedAt) >= Date.parse(since);

/** The one of two dates that reads more. */
export function furthestBack(a: ReadSince, b: ReadSince): ReadSince {
  if (a === null || b === null) return null;
  return Date.parse(a) < Date.parse(b) ? a : b;
}
