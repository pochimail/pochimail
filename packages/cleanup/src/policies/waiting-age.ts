const DAY_MS = 86_400_000;

export function oldestWaitingDays(receivedAt: string | null, now: Date): number {
  if (receivedAt === null) return 0;
  return Math.max(0, Math.floor((now.getTime() - Date.parse(receivedAt)) / DAY_MS));
}
