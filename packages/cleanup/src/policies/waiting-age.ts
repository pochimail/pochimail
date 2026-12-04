const DAY_MS = 86_400_000;

/** Age in whole days of the oldest email still needing a reply, given when it was received; 0 when none. */
export function oldestWaitingDays(receivedAt: string | null, now: Date): number {
  if (receivedAt === null) return 0;
  return Math.max(0, Math.floor((now.getTime() - Date.parse(receivedAt)) / DAY_MS));
}
